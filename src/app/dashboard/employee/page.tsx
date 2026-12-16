import AttendanceCard from "@/components/AttendanceCard";
import { FileClock } from "lucide-react";

export default function EmployeeAttendanceDashboard() {
  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center">
          <FileClock className="mr-3 h-8 w-8 text-blue-500 drop-shadow-lg" />
          Daily Punch
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1.5 font-medium">
          Mark your daily Punch In and Punch Out with live location tracking.
        </p>
      </div>

      <AttendanceCard showCalendarAction={false} />
    </div>
  );
}
