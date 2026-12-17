import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Worker from "@/models/Worker";
import DailyWagerLog from "@/models/DailyWagerLog";
import User from "@/models/User"; // Ensure User is loaded for populate
import { verifyRoleAccess } from "@/lib/payrollAuth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const auth = await verifyRoleAccess(["Super", "Admin", "HR"]);
    if (!auth.authorized) return auth.response;

    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date");
    // Default to today in YYYY-MM-DD (Strict Indian Standard Time: Asia/Kolkata)
    const targetDate = dateParam || new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

    await connectToDatabase();

    // 1. Fetch logs for the target date first
    const logs = await DailyWagerLog.find({ date: targetDate })
      .populate("logs.updatedBy", "name email role")
      .lean();

    const loggedWorkerIds = logs.map((l: any) => l.workerId);

    // 2. Fetch all Active workers OR any worker who had logs on this date (preserves historical accuracy)
    const workers = await Worker.find({
      $or: [
        { currentStatus: "Active" },
        { _id: { $in: loggedWorkerIds } }
      ]
    }).sort({ createdAt: -1 }).lean();

    // Aggregate data with O(1) Map lookup
    const logMap = new Map(logs.map((l: any) => [l.workerId.toString(), l]));
    const summary = workers.map((worker: any) => {
      const workerLog = logMap.get(worker._id.toString());
      
      let latestAction = null;
      let inTime = null;
      let outTime = null;
      let currentSite = "N/A";
      let updatedByRole = "N/A";

      if (workerLog && workerLog.logs.length > 0) {
        const sortedLogs = [...workerLog.logs].sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());
        
        // Find IN time
        const inLog = sortedLogs.find(l => l.action === "IN");
        if (inLog) inTime = inLog.time;
        
        // Find OUT time
        const outLog = sortedLogs.find(l => l.action === "OUT");
        if (outLog) outTime = outLog.time;

        // Latest log for current status
        const latest = sortedLogs[sortedLogs.length - 1];
        latestAction = latest.action;
        currentSite = latest.siteName;
        
        if (latest.updatedBy && (latest.updatedBy as any).name) {
          updatedByRole = (latest.updatedBy as any).name;
        } else {
          updatedByRole = "Manager";
        }
      }

      return {
        _id: worker._id,
        name: worker.name,
        skill: worker.skill,
        perHourRate: worker.perHourRate,
        phoneNumber: worker.phoneNumber || "",
        currentStatus: latestAction || "NOT LOGGED IN", // IN, TRANSFER, OUT, or NOT LOGGED IN
        currentSite,
        inTime,
        outTime,
        totalHours: workerLog?.totalHoursCalculated || 0,
        totalPayment: workerLog?.totalPaymentCalculated || 0,
        paymentStatus: workerLog?.paymentStatus || "Pending",
        paidAt: workerLog?.paidAt || null,
        updatedRole: updatedByRole,
      };
    });

    return NextResponse.json({ date: targetDate, summary }, { status: 200 });
  } catch (error: any) {
    console.error("GET Workers Summary Error:", error);
    return NextResponse.json({ message: "Internal Server Error", error: error.message }, { status: 500 });
  }
}
