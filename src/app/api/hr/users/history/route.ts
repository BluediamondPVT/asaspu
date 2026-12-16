import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Attendance from "@/models/Attendance";
import Leave from "@/models/Leave";
import { verifyRoleAccess } from "@/lib/payrollAuth";

export async function GET(request: Request) {
  try {
    const auth = await verifyRoleAccess(["Super", "Admin", "HR"]);
    if (!auth.authorized) return auth.response;

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

    if (!userId) return NextResponse.json({ message: "User ID required" }, { status: 400 });

    await connectToDatabase();
    
    // Fetch attendance and leaves with lean() for fast profile insights
    const [attendances, leaves] = await Promise.all([
      Attendance.find({ userId }).sort({ date: -1 }).limit(100).lean(),
      Leave.find({ userId }).sort({ date: -1 }).limit(100).lean(),
    ]);

    return NextResponse.json({ attendances, leaves });
  } catch (error) {
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}