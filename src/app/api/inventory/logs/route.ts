import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import InventoryLog from "@/models/InventoryLog";
import Site from "@/models/Site";
import Vendor from "@/models/Vendor";
import { verifyInventoryAccess } from "@/lib/payrollAuth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await verifyInventoryAccess();
    if (!auth.authorized) return auth.response;

    const isHR = auth.role.includes("HR");

    await connectToDatabase();
    void Site;
    void Vendor;

    const { searchParams } = new URL(req.url);
    const siteId = (searchParams.get("siteId") || "").trim();
    const type = (searchParams.get("type") || "").trim();
    const date = (searchParams.get("date") || "").trim();

    const filter: Record<string, any> = {};
    if (siteId && siteId !== "ALL") filter.siteId = siteId;
    if (type && type !== "ALL") filter.type = type;
    if (date) filter.date = date;

    const query = InventoryLog.find(filter)
      .populate("siteId", "name")
      .populate("relatedSiteId", "name")
      .sort({ date: -1, createdAt: -1 })
      .limit(150);

    if (!isHR) {
      query.populate("vendorId", "name firmName");
    }

    const rawLogs = await query.lean();

    // HR Safe View: strip vendor identifiers and bill remarks
    const logs = isHR
      ? rawLogs.map((l: any) => ({
          _id: l._id,
          type: l.type,
          siteId: l.siteId,
          relatedSiteId: l.relatedSiteId,
          materialName: l.materialName,
          unit: l.unit,
          qty: l.qty,
          date: l.date,
          issuedTo: l.issuedTo,
          remarks:
            l.type === "INWARD" ? "Material received at site" : l.remarks || "",
          createdBy: l.createdBy,
          createdAt: l.createdAt,
        }))
      : rawLogs;

    return NextResponse.json({ logs, isHR }, { status: 200 });
  } catch (error: any) {
    console.error("GET /api/inventory/logs error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch inventory logs" },
      { status: 500 }
    );
  }
}
