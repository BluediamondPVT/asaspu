"use client";

import { useState } from "react";
import { ClipboardList, CalendarDays, CheckCircle2 } from "lucide-react";
import LeaveBalancesWidget from "@/components/attendance/LeaveBalancesWidget";
import LeaveForm from "@/components/attendance/LeaveForm";

export default function EmployeeLeavesPage() {
  const todayStr = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [successMsg, setSuccessMsg] = useState("");

  const handleSuccess = () => {
    setRefreshTrigger((prev) => prev + 1);
    setSuccessMsg(`Leave request submitted for ${selectedDate}!`);
    setTimeout(() => setSuccessMsg(""), 5000);
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center">
          <ClipboardList className="mr-3 h-8 w-8 text-blue-500 drop-shadow-lg" />
          Request Leave &amp; Balances
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1.5 font-medium">
          Check your annual leave quotas and submit new leave requests.
        </p>
      </div>

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 flex items-center gap-2 font-semibold text-sm">
          <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
          {successMsg}
        </div>
      )}

      {/* Leave Balances */}
      <LeaveBalancesWidget refreshTrigger={refreshTrigger} />

      {/* Leave Request Section */}
      <div className="max-w-2xl bg-white/70 dark:bg-slate-900/50 backdrop-blur-xl rounded-3xl border border-slate-200 dark:border-white/10 p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-blue-500" />
              Apply for Leave
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Select the date you want to request leave for.
            </p>
          </div>
          <input
            type="date"
            value={selectedDate}
            min={todayStr}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500/50"
          />
        </div>

        <LeaveForm
          selectedDate={selectedDate}
          onClose={() => {}}
          onSuccess={handleSuccess}
          embedded={true}
        />
      </div>
    </div>
  );
}
