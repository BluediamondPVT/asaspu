// src/app/api/hr/payroll/approve/route.ts
import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import PayrollRecord from "@/models/PayrollRecord";
import { verifyPayrollAccess } from "@/lib/payrollAuth";

export const dynamic = "force-dynamic";

export async function PUT(req: NextRequest) {
  try {
    const auth = await verifyPayrollAccess();
    if (!auth.authorized) return auth.response;

    await connectToDatabase();
    const approvedBy = auth.email;

    const body = await req.json();
    const { periodMonth, userId } = body;

    if (!periodMonth) {
      return NextResponse.json({ error: "periodMonth is required" }, { status: 400 });
    }

    const filter: any = { periodMonth, status: { $ne: "APPROVED_LOCKED" } };
    if (userId) {
      filter.userId = userId;
    }

    const updateResult = await PayrollRecord.updateMany(filter, {
      $set: {
        status: "APPROVED_LOCKED",
        approvedBy,
        approvedAt: new Date(),
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: `Successfully locked ${updateResult.modifiedCount} payroll records.`,
        lockedCount: updateResult.modifiedCount,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("PUT Payroll Approve Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
