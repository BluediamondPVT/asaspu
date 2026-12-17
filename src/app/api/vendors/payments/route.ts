import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Vendor from "@/models/Vendor";
import VendorTransaction from "@/models/VendorTransaction";
import { verifyVendorAccess } from "@/lib/payrollAuth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const auth = await verifyVendorAccess();
    if (!auth.authorized) return auth.response;

    const body = await req.json();
    const { vendorId, amount, date, paymentMode, referenceNo, remarks } = body;
    const numAmount = Number(amount);

    if (!vendorId || !date || Number.isNaN(numAmount) || numAmount <= 0) {
      return NextResponse.json(
        { error: "Vendor, Date, and a valid payment amount > 0 are required" },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const vendor = await Vendor.findById(vendorId);
    if (!vendor || !vendor.isActive) {
      return NextResponse.json({ error: "Vendor not found" }, { status: 404 });
    }

    const roundedAmount = Number(numAmount.toFixed(2));

    const transaction = await VendorTransaction.create({
      type: "PAYMENT",
      vendorId,
      date: String(date),
      items: [],
      totalAmount: roundedAmount,
      paymentMode: paymentMode || "UPI",
      referenceNo: String(referenceNo || "").trim(),
      remarks: String(remarks || "").trim(),
      createdBy: auth.email,
    });

    const updatedVendor = await Vendor.findByIdAndUpdate(
      vendorId,
      {
        $inc: {
          totalPaid: roundedAmount,
          pendingBalance: -roundedAmount,
        },
      },
      { new: true }
    );

    return NextResponse.json(
      {
        message: "Payment recorded successfully",
        transaction,
        vendor: updatedVendor,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST /api/vendors/payments error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to record payment" },
      { status: 500 }
    );
  }
}
