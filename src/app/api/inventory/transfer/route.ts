import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import SiteInventory from "@/models/SiteInventory";
import InventoryLog from "@/models/InventoryLog";
import Site from "@/models/Site";
import { verifyInventoryAccess } from "@/lib/payrollAuth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const auth = await verifyInventoryAccess();
    if (!auth.authorized) return auth.response;

    const body = await req.json();
    const { inventoryId, toSiteId, qty, remarks } = body;
    const numQty = Number(qty);

    if (!inventoryId || !toSiteId || Number.isNaN(numQty) || numQty <= 0) {
      return NextResponse.json(
        { error: "Source item, destination site, and quantity > 0 are required" },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const [sourceItem, destSite] = await Promise.all([
      SiteInventory.findById(inventoryId),
      Site.findById(toSiteId),
    ]);

    if (!sourceItem) {
      return NextResponse.json({ error: "Source inventory item not found" }, { status: 404 });
    }
    if (!destSite) {
      return NextResponse.json({ error: "Destination site not found" }, { status: 404 });
    }
    if (sourceItem.siteId.toString() === toSiteId) {
      return NextResponse.json(
        { error: "Destination site must be different from source site" },
        { status: 400 }
      );
    }

    // Atomic check-and-decrement on source site
    const updatedSource = await SiteInventory.findOneAndUpdate(
      { _id: inventoryId, currentQty: { $gte: numQty } },
      { $inc: { currentQty: -numQty } },
      { new: true }
    );

    if (!updatedSource) {
      return NextResponse.json(
        {
          error: `Insufficient stock on source site. Available: ${sourceItem.currentQty} ${sourceItem.unit}`,
        },
        { status: 400 }
      );
    }

    // Upsert destination site stock
    const updatedDest = await SiteInventory.findOneAndUpdate(
      { siteId: toSiteId, materialName: sourceItem.materialName },
      {
        $inc: { currentQty: numQty },
        $setOnInsert: {
          unit: sourceItem.unit,
          minThreshold: sourceItem.minThreshold ?? 10,
        },
      },
      { upsert: true, new: true }
    );

    const todayIST = new Date().toLocaleDateString("en-CA", {
      timeZone: "Asia/Kolkata",
    });
    const note = String(remarks || "").trim();

    await Promise.all([
      InventoryLog.create({
        type: "TRANSFER_OUT",
        siteId: sourceItem.siteId,
        relatedSiteId: toSiteId,
        materialName: sourceItem.materialName,
        unit: sourceItem.unit,
        qty: numQty,
        date: todayIST,
        remarks: note || `Transferred to ${destSite.name}`,
        createdBy: auth.email,
      }),
      InventoryLog.create({
        type: "TRANSFER_IN",
        siteId: toSiteId,
        relatedSiteId: sourceItem.siteId,
        materialName: sourceItem.materialName,
        unit: sourceItem.unit,
        qty: numQty,
        date: todayIST,
        remarks: note || "Received via site transfer",
        createdBy: auth.email,
      }),
    ]);

    return NextResponse.json(
      {
        message: `Transferred ${numQty} ${sourceItem.unit} to ${destSite.name}`,
        source: updatedSource,
        destination: updatedDest,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("POST /api/inventory/transfer error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to transfer stock" },
      { status: 500 }
    );
  }
}
