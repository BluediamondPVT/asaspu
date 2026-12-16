import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Leave from "@/models/Leave";
import User from "@/models/User";
import { verifyRoleAccess } from "@/lib/payrollAuth";

export async function GET(request: Request) {
  try {
    const auth = await verifyRoleAccess(["Super", "Admin", "HR"]);
    if (!auth.authorized) return auth.response;

    await connectToDatabase();

    const allLeaves = await Leave.find()
      .populate({
        path: "userId",
        select: "name role",
        populate: { path: "role", select: "name" },
      })
      .sort({ date: -1 })
      .lean();

    // Pre-compute approved leave counts per (userId, YYYY-MM) in O(N)
    const approvedCountMap = new Map<string, number>();
    for (const l of allLeaves as any[]) {
      if (l.status === "Approved" && l.date) {
        const uId = l.userId?._id?.toString() || l.userId?.toString();
        const key = `${uId}_${String(l.date).slice(0, 7)}`;
        approvedCountMap.set(key, (approvedCountMap.get(key) || 0) + 1);
      }
    }

    const formattedLeaves = allLeaves.map((leave: any) => {
      const periodMonth = leave.date ? String(leave.date).slice(0, 7) : "";
      const userIdStr = leave.userId?._id?.toString() || leave.userId?.toString();
      const approvedCountInMonth = approvedCountMap.get(`${userIdStr}_${periodMonth}`) || 0;
      const isLWP = leave.type === "LWP";
      const payImpactText = isLWP
        ? "LWP (Unpaid)"
        : `Paid Leave (${leave.type || "Standard"})`;

      if (leave.userId && typeof leave.userId === "object") {
        let roleName = "Staff";
        if (leave.userId.role && typeof leave.userId.role === "object" && leave.userId.role.name) {
          roleName = leave.userId.role.name;
        } else if (typeof leave.userId.role === "string") {
          roleName = leave.userId.role;
        }
        return {
          ...leave,
          approvedLeavesThisMonth: approvedCountInMonth,
          isPaidLeaveQuotaUsed: isLWP,
          payImpactText,
          userId: {
            ...leave.userId,
            role: roleName,
          },
        };
      }
      return {
        ...leave,
        approvedLeavesThisMonth: approvedCountInMonth,
        isPaidLeaveQuotaUsed: isLWP,
        payImpactText,
      };
    });

    return NextResponse.json({ leaves: formattedLeaves }, { status: 200 });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Error fetching leaves", error: error.message },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await verifyRoleAccess(["Super", "Admin", "HR"]);
    if (!auth.authorized) return auth.response;

    await connectToDatabase();
    const body = await request.json();
    const { leaveId, id, _id, status } = body; // status = "Approved" | "Rejected"
    const targetId = leaveId || id || _id;

    if (!targetId || !status) {
      return NextResponse.json(
        { message: "leaveId and status are required" },
        { status: 400 }
      );
    }

    const updatedLeave = await Leave.findByIdAndUpdate(
      targetId,
      { status },
      { new: true }
    ).populate({
      path: "userId",
      select: "name role",
      populate: { path: "role", select: "name" },
    });

    if (!updatedLeave) {
      return NextResponse.json(
        { message: "Leave request not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { message: `Leave ${status} successfully`, leave: updatedLeave },
      { status: 200 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { message: "Error updating leave", error: error.message },
      { status: 500 }
    );
  }
}