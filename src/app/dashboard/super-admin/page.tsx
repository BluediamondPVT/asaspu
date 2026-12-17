// src/app/dashboard/super-admin/page.tsx
import {
  Users,
  Clock,
  FileCheck2,
  Wallet,
  UserPlus,
  CalendarDays,
  HardHat,
  ArrowRight,
  MapPin,
  Sparkles,
  Truck,
  Package,
} from "lucide-react";
import Link from "next/link";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import Role from "@/models/Role";
import Attendance from "@/models/Attendance";
import Leave from "@/models/Leave";
import Worker from "@/models/Worker";
import PayrollRecord from "@/models/PayrollRecord";
import PublicHoliday from "@/models/PublicHoliday";
import Vendor from "@/models/Vendor";
import SiteInventory from "@/models/SiteInventory";
import SuperAdminCharts, {
  DailyTrendItem,
  WorkforceBreakdown,
} from "@/components/dashboard/SuperAdminCharts";

export const dynamic = "force-dynamic";

export default async function SuperAdminDashboard() {
  await connectToDatabase();

  const now = new Date();
  const todayIST = now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const currentMonthIST = todayIST.slice(0, 7);

  // Build last 7 IST dates (YYYY-MM-DD)
  const last7Dates: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    last7Dates.push(d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }));
  }

  // Exclude Super_Admin from staff attendance/payroll counts
  const superAdminRoles = await Role.find({ name: { $regex: /^Super/i } })
    .select("_id")
    .lean();
  const superAdminRoleIds = superAdminRoles.map((r: any) => r._id);
  const staffFilter = {
    isActive: true,
    ...(superAdminRoleIds.length > 0 ? { role: { $nin: superAdminRoleIds } } : {}),
  };

  const [
    totalStaff,
    todayAttendances,
    last7Attendances,
    todayApprovedLeaves,
    pendingLeaves,
    activeWorkers,
    monthPayrolls,
    upcomingHoliday,
    activeVendors,
    lowStockCount,
  ] = await Promise.all([
    User.countDocuments(staffFilter),
    Attendance.find({ date: todayIST })
      .populate("userId", "name email")
      .sort({ "punchIn.time": -1 })
      .lean(),
    Attendance.find({ date: { $in: last7Dates } })
      .select("date status")
      .lean(),
    Leave.countDocuments({ date: todayIST, status: "Approved" }),
    Leave.countDocuments({ status: "Pending" }),
    Worker.countDocuments({ currentStatus: "Active" }),
    PayrollRecord.find({ periodMonth: currentMonthIST })
      .select("netPayableAmount status")
      .lean(),
    PublicHoliday.findOne({ isActive: true, dateString: { $gte: todayIST } })
      .sort({ dateString: 1 })
      .lean(),
    Vendor.find({ isActive: true }).select("pendingBalance").lean(),
    SiteInventory.countDocuments({ $expr: { $lte: ["$currentQty", "$minThreshold"] } }),
  ]);

  const totalVendorDues = activeVendors.reduce(
    (acc: number, v: any) => acc + (v.pendingBalance || 0),
    0
  );

  // Payroll summary
  const totalPayrollEst = monthPayrolls.reduce(
    (acc: number, rec: any) => acc + (rec.netPayableAmount || 0),
    0
  );
  const lockedPayrollCount = monthPayrolls.filter(
    (rec: any) => rec.status === "APPROVED_LOCKED"
  ).length;

  // Today's breakdown
  let presentToday = 0;
  let halfDayToday = 0;
  for (const att of todayAttendances as any[]) {
    if (att.status === "Present" || att.status === "In Progress") {
      presentToday += 1;
    } else if (att.status === "Half Day") {
      halfDayToday += 1;
    }
  }
  const notPunched = Math.max(
    0,
    totalStaff - presentToday - halfDayToday - todayApprovedLeaves
  );
  const breakdown: WorkforceBreakdown = {
    present: presentToday,
    halfDay: halfDayToday,
    onLeave: todayApprovedLeaves,
    notPunched,
  };

  // 7-Day Trend aggregation
  const trendMap = new Map<string, { present: number; halfDay: number; absent: number }>();
  for (const d of last7Dates) {
    trendMap.set(d, { present: 0, halfDay: 0, absent: 0 });
  }
  for (const att of last7Attendances as any[]) {
    const bucket = trendMap.get(att.date);
    if (!bucket) continue;
    if (att.status === "Present" || att.status === "In Progress") {
      bucket.present += 1;
    } else if (att.status === "Half Day") {
      bucket.halfDay += 1;
    } else if (att.status === "Absent") {
      bucket.absent += 1;
    }
  }
  const trend: DailyTrendItem[] = last7Dates.map((d) => {
    const counts = trendMap.get(d)!;
    const label = new Date(d + "T00:00:00").toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
    });
    return { date: d, label, ...counts };
  });

  const stats = [
    {
      name: "Total Staff",
      value: String(totalStaff),
      change: `${activeWorkers} daily wagers active`,
      href: "/dashboard/super-admin/manage-users",
      icon: Users,
      color: "text-blue-500",
      bg: "bg-blue-500/10 border-blue-500/20",
    },
    {
      name: "Punched In Today",
      value: `${presentToday + halfDayToday} / ${totalStaff}`,
      change: `${notPunched} not punched yet`,
      href: "/dashboard/hr/attendance",
      icon: Clock,
      color: "text-emerald-500",
      bg: "bg-emerald-500/10 border-emerald-500/20",
    },
    {
      name: "Pending Leaves",
      value: String(pendingLeaves),
      change: "Awaiting HR approval",
      href: "/dashboard/hr/leaves",
      icon: FileCheck2,
      color: "text-amber-500",
      bg: "bg-amber-500/10 border-amber-500/20",
    },
    {
      name: `Payroll (${currentMonthIST})`,
      value: `₹${Math.round(totalPayrollEst).toLocaleString("en-IN")}`,
      change: `${lockedPayrollCount}/${monthPayrolls.length} records locked`,
      href: "/dashboard/hr/payroll",
      icon: Wallet,
      color: "text-purple-500",
      bg: "bg-purple-500/10 border-purple-500/20",
    },
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          System Overview
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1.5 font-medium">
          Real-time attendance analytics, workforce status, and payroll summary.
        </p>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Link
              key={index}
              href={stat.href}
              className="relative overflow-hidden rounded-2xl bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/60 dark:border-white/10 p-6 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all group"
            >
              <div className="relative flex justify-between items-start z-10">
                <div>
                  <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                    {stat.name}
                  </p>
                  <p className="text-3xl font-bold text-slate-900 dark:text-white mt-2 tracking-tight">
                    {stat.value}
                  </p>
                </div>
                <div className={`p-3 rounded-xl border ${stat.bg} ${stat.color}`}>
                  <Icon className="h-6 w-6" strokeWidth={2} />
                </div>
              </div>
              <div className="relative mt-4 flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400 z-10">
                <span className="truncate">{stat.change}</span>
                <ArrowRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-blue-500" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Interactive Graphs Row */}
      <SuperAdminCharts
        trend={trend}
        breakdown={breakdown}
        totalStaff={totalStaff}
      />

      {/* Live Attendance Feed + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Live Attendance Feed */}
        <div className="lg:col-span-2 rounded-2xl bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/60 dark:border-white/10 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Today&apos;s Live Attendance ({todayIST})
            </h2>
            <Link
              href="/dashboard/hr/attendance"
              className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              Full Register →
            </Link>
          </div>

          <div className="space-y-3">
            {todayAttendances.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
                No staff punches logged yet today.
              </p>
            ) : (
              todayAttendances.slice(0, 6).map((att: any) => (
                <div
                  key={att._id.toString()}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-xl bg-slate-50/70 dark:bg-white/5 border border-slate-200/60 dark:border-white/5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {att.userId?.name || "Staff Member"}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate mt-0.5">
                      <MapPin className="h-3 w-3 shrink-0 text-blue-500" />
                      {att.punchIn?.location?.address || "Location logged"}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {att.punchIn?.time
                        ? new Date(att.punchIn.time).toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                            timeZone: "Asia/Kolkata",
                          })
                        : "--:--"}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        att.status === "Present"
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : att.status === "In Progress"
                          ? "bg-blue-500/15 text-blue-600 dark:text-blue-400"
                          : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      {att.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Quick Actions & Upcoming Holiday */}
        <div className="rounded-2xl bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/60 dark:border-white/10 p-6 shadow-sm flex flex-col justify-between gap-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">
              Quick Actions
            </h2>
            <div className="grid grid-cols-1 gap-2.5">
              <Link
                href="/dashboard/super-admin/manage-users"
                className="flex items-center justify-between p-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm transition-colors"
              >
                <span className="flex items-center gap-2">
                  <UserPlus className="h-4 w-4" /> Add Staff / Employee
                </span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/dashboard/hr/daily-wagers"
                className="flex items-center justify-between p-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-800 dark:text-slate-200 font-semibold text-sm transition-colors"
              >
                <span className="flex items-center gap-2">
                  <HardHat className="h-4 w-4 text-purple-500" /> Site Daily Wagers ({activeWorkers})
                </span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/dashboard/hr/holidays"
                className="flex items-center justify-between p-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-800 dark:text-slate-200 font-semibold text-sm transition-colors"
              >
                <span className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-teal-500" /> Manage Holidays
                </span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/dashboard/vendor"
                className="flex items-center justify-between p-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-800 dark:text-slate-200 font-semibold text-sm transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Truck className="h-4 w-4 text-rose-500" /> Vendor Dues (₹{Math.round(totalVendorDues).toLocaleString("en-IN")})
                </span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/dashboard/inventory"
                className="flex items-center justify-between p-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-800 dark:text-slate-200 font-semibold text-sm transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Package className="h-4 w-4 text-amber-500" /> Site Inventory ({lowStockCount} low)
                </span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-teal-500/10 border border-teal-500/20">
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" /> Upcoming Holiday
            </p>
            {upcomingHoliday ? (
              <div className="mt-1.5">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {(upcomingHoliday as any).name}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {(upcomingHoliday as any).dateString} • {(upcomingHoliday as any).type}
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                No upcoming holidays scheduled.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
