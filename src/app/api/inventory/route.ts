import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import SiteInventory from "@/models/SiteInventory";
import InventoryLog from "@/models/InventoryLog";
import Site from "@/models/Site";
import { verifyInventoryAccess } from "@/lib/payrollAuth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await verifyInventoryAccess();
    if (!auth.authorized) return auth.response;

    await connectToDatabase();
    void Site;

    const { searchParams } = new URL(req.url);
    const siteId = (searchParams.get("siteId") || "").trim();
    const search = (searchParams.get("search") || "").trim();
    const lowStockOnly = searchParams.get("lowStockOnly") === "true";

    const filter: Record<string, any> = {};
    if (siteId && siteId !== "ALL") {
      filter.siteId = siteId;
    }
    if (search) {
      const safe = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.materialName = new RegExp(safe, "i");
    }
    if (lowStockOnly) {
      filter.$expr = { $lte: ["$currentQty", "$minThreshold"] };
    }

    const items = await SiteInventory.find(filter)
      .populate("siteId", "name location status")
      .sort({ updatedAt: -1 })
      .lean();

    const uniqueSites = new Set<string>();
    let lowStockCount = 0;
    for (const item of items as any[]) {
      if (item.siteId?._id) {
        uniqueSites.add(item.siteId._id.toString());
      }
      if ((item.currentQty ?? 0) <= (item.minThreshold ?? 0)) {
        lowStockCount += 1;
      }
    }

    return NextResponse.json(
      {
        items,
        summary: {
          totalItems: items.length,
          activeSitesCount: uniqueSites.size,
          lowStockCount,
        },
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("GET /api/inventory error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch inventory" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await verifyInventoryAccess();
    if (!auth.authorized) return auth.response;

    const body = await req.json();
    const inventoryId = String(body.inventoryId || "").trim();
    const siteId = String(body.siteId || "").trim();
    const materialName = String(body.materialName || "").trim();
    const unit = String(body.unit || "Bags").trim();
    const qty = Number(body.qty);
    const minThreshold =
      body.minThreshold !== undefined ? Number(body.minThreshold) : 10;
    const remarks = String(body.remarks || "Opening / manual stock entry").trim();

    if (!siteId || !materialName || Number.isNaN(qty) || qty <= 0) {
      return NextResponse.json(
        { error: "Site, Material Name, and Qty > 0 are required" },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const site = await Site.findById(siteId);
    if (!site) {
      return NextResponse.json({ error: "Site not found" }, { status: 404 });
    }

    const safeName = materialName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const existingItem = inventoryId
      ? await SiteInventory.findById(inventoryId)
      : await SiteInventory.findOne({
          siteId,
          materialName: { $regex: new RegExp(`^${safeName}$`, "i") },
        });

    const updatedItem = existingItem
      ? await SiteInventory.findByIdAndUpdate(
          existingItem._id,
          {
            $inc: { currentQty: qty },
            $set: {
              unit,
              ...(Number.isNaN(minThreshold) ? {} : { minThreshold: Math.max(0, minThreshold) }),
            },
          },
          { new: true }
        )
      : await SiteInventory.create({
          siteId,
          materialName,
          unit,
          currentQty: qty,
          minThreshold: Number.isNaN(minThreshold) ? 10 : Math.max(0, minThreshold),
        });

    const todayIST = new Date().toLocaleDateString("en-CA", {
      timeZone: "Asia/Kolkata",
    });

    await InventoryLog.create({
      type: "OPENING",
      siteId,
      materialName,
      unit,
      qty,
      date: todayIST,
      remarks,
      createdBy: auth.email,
    });

    return NextResponse.json(
      { message: "Stock added successfully", item: updatedItem },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST /api/inventory error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to add stock" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await verifyInventoryAccess();
    if (!auth.authorized) return auth.response;

    const body = await req.json();
    const { id, minThreshold, unit } = body;

    if (!id) {
      return NextResponse.json({ error: "Inventory item ID is required" }, { status: 400 });
    }

    await connectToDatabase();
    const updateData: Record<string, any> = {};
    if (minThreshold !== undefined && !Number.isNaN(Number(minThreshold))) {
      updateData.minThreshold = Math.max(0, Number(minThreshold));
    }
    if (unit && String(unit).trim()) {
      updateData.unit = String(unit).trim();
    }

    const updated = await SiteInventory.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true }
    );

    if (!updated) {
      return NextResponse.json({ error: "Inventory item not found" }, { status: 404 });
    }

    return NextResponse.json(
      { message: "Inventory settings updated", item: updated },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("PUT /api/inventory error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update inventory" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await verifyInventoryAccess();
    if (!auth.authorized) return auth.response;

    const { searchParams } = new URL(req.url);
    let id = searchParams.get("id");
    if (!id) {
      const body = await req.json().catch(() => ({}));
      id = body.id;
    }

    if (!id) {
      return NextResponse.json({ error: "Inventory item ID is required" }, { status: 400 });
    }

    await connectToDatabase();
    const deleted = await SiteInventory.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: "Inventory item not found" }, { status: 404 });
    }

    return NextResponse.json(
      { message: "Inventory item deleted successfully" },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("DELETE /api/inventory error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete inventory item" },
      { status: 500 }
    );
  }
}
