import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import SiteInventory from "@/models/SiteInventory";
import InventoryLog from "@/models/InventoryLog";
import { verifyInventoryAccess } from "@/lib/payrollAuth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const auth = await verifyInventoryAccess();
    if (!auth.authorized) return auth.response;

    const body = await req.json();
    const { inventoryId, qty, issuedTo, remarks } = body;
    const numQty = Number(qty);

    if (!inventoryId || Number.isNaN(numQty) || numQty <= 0) {
      return NextResponse.json(
        { error: "Inventory item ID and valid quantity > 0 are required" },
        { status: 400 }
      );
    }

    await connectToDatabase();

    // Atomic check-and-decrement so stock can never go negative
    const updated = await SiteInventory.findOneAndUpdate(
      { _id: inventoryId, currentQty: { $gte: numQty } },
      { $inc: { currentQty: -numQty } },
      { new: true }
    );

    if (!updated) {
      const exists = await SiteInventory.findById(inventoryId).lean();
      if (!exists) {
        return NextResponse.json({ error: "Inventory item not found" }, { status: 404 });
      }
      return NextResponse.json(
        {
          error: `Insufficient stock. Available: ${(exists as any).currentQty} ${(exists as any).unit}`,
        },
        { status: 400 }
      );
    }

    const todayIST = new Date().toLocaleDateString("en-CA", {
      timeZone: "Asia/Kolkata",
    });

    await InventoryLog.create({
      type: "ISSUE",
      siteId: updated.siteId,
      materialName: updated.materialName,
      unit: updated.unit,
      qty: numQty,
      date: todayIST,
      issuedTo: String(issuedTo || "").trim(),
      remarks: String(remarks || "").trim(),
      createdBy: auth.email,
    });

    return NextResponse.json(
      { message: "Material issued successfully", item: updated },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("POST /api/inventory/issue error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to issue material" },
      { status: 500 }
    );
  }
}
