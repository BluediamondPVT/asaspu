import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Vendor from "@/models/Vendor";
import VendorTransaction from "@/models/VendorTransaction";
import Site from "@/models/Site";
import { verifyVendorAccess } from "@/lib/payrollAuth";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const auth = await verifyVendorAccess();
    if (!auth.authorized) return auth.response;

    const resolvedParams = await Promise.resolve(context.params);
    const vendorId = resolvedParams.id;

    await connectToDatabase();
    // Ensure Site model is registered for populate
    void Site;

    const [vendor, transactions] = await Promise.all([
      Vendor.findById(vendorId).lean(),
      VendorTransaction.find({ vendorId })
        .populate("siteId", "name")
        .sort({ date: -1, createdAt: -1 })
        .lean(),
    ]);

    if (!vendor) {
      return NextResponse.json({ error: "Vendor not found" }, { status: 404 });
    }

    return NextResponse.json({ vendor, transactions }, { status: 200 });
  } catch (error: any) {
    console.error("GET /api/vendors/[id]/ledger error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch vendor ledger" },
      { status: 500 }
    );
  }
}
