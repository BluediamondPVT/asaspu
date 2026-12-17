import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Vendor from "@/models/Vendor";
import Site from "@/models/Site";
import VendorTransaction from "@/models/VendorTransaction";
import SiteInventory from "@/models/SiteInventory";
import InventoryLog from "@/models/InventoryLog";
import { verifyVendorAccess } from "@/lib/payrollAuth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await verifyVendorAccess();
    if (!auth.authorized) return auth.response;

    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const vendorId = searchParams.get("vendorId");
    const siteId = searchParams.get("siteId");

    const filter: Record<string, any> = { type: "BILL" };
    if (vendorId) filter.vendorId = vendorId;
    if (siteId) filter.siteId = siteId;

    const bills = await VendorTransaction.find(filter)
      .populate("vendorId", "name firmName")
      .populate("siteId", "name")
      .sort({ date: -1, createdAt: -1 })
      .limit(50)
      .lean();

    return NextResponse.json({ bills }, { status: 200 });
  } catch (error: any) {
    console.error("GET /api/vendors/bills error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch bills" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await verifyVendorAccess();
    if (!auth.authorized) return auth.response;

    const body = await req.json();
    const { vendorId, siteId, billNo, date, items, remarks } = body;

    if (!vendorId || !siteId || !date || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "Vendor, Site, Date, and at least one material item are required" },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const [vendor, site] = await Promise.all([
      Vendor.findById(vendorId),
      Site.findById(siteId),
    ]);

    if (!vendor || !vendor.isActive) {
      return NextResponse.json({ error: "Vendor not found" }, { status: 404 });
    }
    if (!site) {
      return NextResponse.json({ error: "Site not found" }, { status: 404 });
    }

    const normalizedItems = [];
    let totalAmount = 0;

    for (const raw of items) {
      const materialName = String(raw.materialName || "").trim();
      const unit = String(raw.unit || "Nos").trim();
      const qty = Number(raw.qty);
      const rate = Number(raw.rate);

      if (!materialName || Number.isNaN(qty) || qty <= 0 || Number.isNaN(rate) || rate < 0) {
        return NextResponse.json(
          { error: "Each item must have a valid material name, qty > 0, and rate >= 0" },
          { status: 400 }
        );
      }

      const amount = Number((qty * rate).toFixed(2));
      totalAmount += amount;
      normalizedItems.push({ materialName, unit, qty, rate, amount });
    }

    totalAmount = Number(totalAmount.toFixed(2));

    // 1. Create VendorTransaction (BILL)
    const transaction = await VendorTransaction.create({
      type: "BILL",
      vendorId,
      siteId,
      billNo: String(billNo || "").trim(),
      date: String(date),
      items: normalizedItems,
      totalAmount,
      remarks: String(remarks || "").trim(),
      createdBy: auth.email,
    });

    // 2. Update Vendor financial totals
    await Vendor.findByIdAndUpdate(vendorId, {
      $inc: {
        totalBilled: totalAmount,
        pendingBalance: totalAmount,
      },
    });

    // 3. Auto-sync SiteInventory & create INWARD InventoryLogs for each item
    await Promise.all(
      normalizedItems.map(async (item) => {
        const safeName = item.materialName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const existingItem = await SiteInventory.findOne({
          siteId,
          materialName: { $regex: new RegExp(`^${safeName}$`, "i") },
        });

        if (existingItem) {
          await SiteInventory.findByIdAndUpdate(existingItem._id, {
            $inc: { currentQty: item.qty },
          });
        } else {
          await SiteInventory.create({
            siteId,
            materialName: item.materialName,
            unit: item.unit,
            currentQty: item.qty,
            minThreshold: 10,
          });
        }

        await InventoryLog.create({
          type: "INWARD",
          siteId,
          vendorId,
          transactionId: transaction._id,
          materialName: item.materialName,
          unit: item.unit,
          qty: item.qty,
          date: String(date),
          remarks: `Bill ${billNo ? `#${billNo}` : ""} from ${vendor.name}`.trim(),
          createdBy: auth.email,
        });
      })
    );

    return NextResponse.json(
      {
        message: "Material bill saved & site inventory updated automatically",
        transaction,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST /api/vendors/bills error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to save material bill" },
      { status: 500 }
    );
  }
}
