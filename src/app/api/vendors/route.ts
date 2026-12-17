import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Vendor from "@/models/Vendor";
import { verifyVendorAccess } from "@/lib/payrollAuth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await verifyVendorAccess();
    if (!auth.authorized) return auth.response;

    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const search = (searchParams.get("search") || "").trim();
    const category = (searchParams.get("category") || "").trim();

    const filter: Record<string, any> = { isActive: true };
    if (category && category !== "ALL") {
      filter.category = category;
    }
    if (search) {
      const safe = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(safe, "i");
      filter.$or = [{ name: regex }, { firmName: regex }, { phone: regex }];
    }

    const vendors = await Vendor.find(filter).sort({ createdAt: -1 }).lean();

    let totalBilled = 0;
    let totalPaid = 0;
    let totalPending = 0;
    for (const v of vendors as any[]) {
      totalBilled += v.totalBilled || 0;
      totalPaid += v.totalPaid || 0;
      totalPending += v.pendingBalance || 0;
    }

    return NextResponse.json(
      {
        vendors,
        summary: {
          totalVendors: vendors.length,
          totalBilled: Number(totalBilled.toFixed(2)),
          totalPaid: Number(totalPaid.toFixed(2)),
          totalPending: Number(totalPending.toFixed(2)),
        },
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("GET /api/vendors error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch vendors" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await verifyVendorAccess();
    if (!auth.authorized) return auth.response;

    const body = await req.json();
    const name = String(body.name || "").trim();
    const firmName = String(body.firmName || "").trim();
    const phone = String(body.phone || "").trim();
    const category = String(body.category || "General Material").trim();
    const gstNumber = String(body.gstNumber || "").trim();
    const address = String(body.address || "").trim();

    if (!name || !phone) {
      return NextResponse.json(
        { error: "Vendor name and phone number are required" },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const vendor = await Vendor.create({
      name,
      firmName,
      phone,
      category,
      gstNumber,
      address,
      totalBilled: 0,
      totalPaid: 0,
      pendingBalance: 0,
      isActive: true,
    });

    return NextResponse.json(
      { message: "Vendor created successfully", vendor },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST /api/vendors error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create vendor" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await verifyVendorAccess();
    if (!auth.authorized) return auth.response;

    const body = await req.json();
    const { id, name, firmName, phone, category, gstNumber, address } = body;

    if (!id) {
      return NextResponse.json({ error: "Vendor ID is required" }, { status: 400 });
    }

    await connectToDatabase();

    const updateData: Record<string, any> = {};
    if (name !== undefined && String(name).trim()) updateData.name = String(name).trim();
    if (firmName !== undefined) updateData.firmName = String(firmName).trim();
    if (phone !== undefined && String(phone).trim()) updateData.phone = String(phone).trim();
    if (category !== undefined && String(category).trim()) updateData.category = String(category).trim();
    if (gstNumber !== undefined) updateData.gstNumber = String(gstNumber).trim();
    if (address !== undefined) updateData.address = String(address).trim();

    const updated = await Vendor.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true }
    );

    if (!updated) {
      return NextResponse.json({ error: "Vendor not found" }, { status: 404 });
    }

    return NextResponse.json(
      { message: "Vendor updated successfully", vendor: updated },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("PUT /api/vendors error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update vendor" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await verifyVendorAccess();
    if (!auth.authorized) return auth.response;

    const { searchParams } = new URL(req.url);
    let id = searchParams.get("id");
    if (!id) {
      const body = await req.json().catch(() => ({}));
      id = body.id;
    }

    if (!id) {
      return NextResponse.json({ error: "Vendor ID is required" }, { status: 400 });
    }

    await connectToDatabase();
    const updated = await Vendor.findByIdAndUpdate(
      id,
      { $set: { isActive: false } },
      { new: true }
    );

    if (!updated) {
      return NextResponse.json({ error: "Vendor not found" }, { status: 404 });
    }

    return NextResponse.json(
      { message: "Vendor removed successfully" },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("DELETE /api/vendors error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete vendor" },
      { status: 500 }
    );
  }
}
