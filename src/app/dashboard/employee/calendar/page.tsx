"use client";

import { useState, useEffect } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, Sparkles, CheckCircle, AlertCircle } from "lucide-react";

export default function EmployeeCalendarPage() {
  const [attendances, setAttendances] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [holidays, setHolidays] = useState<any[]>([]);
  const [viewingRecord, setViewingRecord] = useState<{ date: string; data: any } | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const today = new Date();
  const [currentMonth, setCurrentMonth] = useState(today.getMonth() + 1);
  const [currentYear, setCurrentYear] = useState(today.getFullYear());

  const todayFormatted = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  useEffect(() => {
    const fetchMonthData = async () => {
      setIsLoading(true);
      setViewingRecord(null);
      try {
        const res = await fetch(`/api/attendance/monthly?month=${currentMonth}&year=${currentYear}`);
        const data = await res.json();
        setAttendances(data.attendances || []);
        setLeaves(data.leaves || []);
        setHolidays(data.holidays || []);
      } catch (err) {
        console.error("Failed to fetch calendar:", err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchMonthData();
  }, [currentMonth, currentYear]);

  const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();
  const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const startDayOfWeek = new Date(currentYear, currentMonth - 1, 1).getDay();
  const emptyDays = Array.from({ length: startDayOfWeek }, (_, i) => i);
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const handlePrevMonth = () => {
    if (currentMonth === 1) {
      setCurrentMonth(12);
      setCurrentYear(currentYear - 1);
    } else {
      setCurrentMonth(currentMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 12) {
      setCurrentMonth(1);
      setCurrentYear(currentYear + 1);
    } else {
      setCurrentMonth(currentMonth + 1);
    }
  };

  const getDayStatus = (day: number) => {
    const formattedDate = `${currentYear}-${String(currentMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const att = attendances.find((a) => a.date === formattedDate);
    const leave = leaves.find((l) => l.date === formattedDate);
    const holiday = holidays.find((h) => h.dateString === formattedDate);
    return { att, leave, holiday, formattedDate };
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center">
          <CalendarIcon className="mr-3 h-8 w-8 text-blue-500 drop-shadow-lg" />
          Attendance Calendar
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1.5 font-medium">
          View your monthly attendance logs, punch timings, leaves, and public holidays.
        </p>
      </div>

      <div className="bg-white/70 dark:bg-slate-900/50 backdrop-blur-xl rounded-3xl border border-slate-200 dark:border-white/10 p-6 shadow-sm">
        {/* Month Navigation */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div className="flex items-center space-x-2 bg-slate-100 dark:bg-slate-800/80 px-4 py-2 rounded-2xl border border-slate-200 dark:border-slate-700 w-fit">
            <button onClick={handlePrevMonth} className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors">
              <ChevronLeft className="h-5 w-5 text-slate-700 dark:text-slate-300" />
            </button>
            <span className="text-sm font-bold text-slate-900 dark:text-white w-36 text-center">
              {new Date(currentYear, currentMonth - 1).toLocaleString("default", { month: "long" })} {currentYear}
            </span>
            <button onClick={handleNextMonth} className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors">
              <ChevronRight className="h-5 w-5 text-slate-700 dark:text-slate-300" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600 dark:text-slate-400">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500"></span> Present</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-500"></span> Half Day</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-rose-500"></span> Absent</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-purple-500"></span> Leave</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-teal-500"></span> Holiday</span>
          </div>
        </div>

        {/* Calendar Grid */}
        {isLoading ? (
          <div className="py-16 text-center text-slate-500 dark:text-slate-400 font-medium">
            Loading monthly logs...
          </div>
        ) : (
          <div>
            <div className="grid grid-cols-7 gap-2 mb-3 text-center">
              {weekdays.map((day) => (
                <div key={day} className="text-xs font-bold uppercase text-slate-400 dark:text-slate-500">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2">
              {emptyDays.map((e) => (
                <div key={`empty-${e}`} className="p-3 min-h-[70px] rounded-xl bg-slate-50/50 dark:bg-slate-800/20" />
              ))}

              {daysArray.map((day) => {
                const { att, leave, holiday, formattedDate } = getDayStatus(day);
                const isToday = formattedDate === todayFormatted;
                const isPast = formattedDate < todayFormatted;
                const dayOfWeek = new Date(currentYear, currentMonth - 1, day).getDay();
                const isSunday = dayOfWeek === 0;

                let cellStyle = "bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60 text-slate-700 dark:text-slate-300";
                let badge = null;

                if (holiday) {
                  cellStyle = "bg-teal-50 dark:bg-teal-500/15 border-teal-300 dark:border-teal-500/40 text-teal-800 dark:text-teal-300";
                  badge = <span className="text-[10px] font-bold flex items-center gap-0.5 truncate"><Sparkles className="h-2.5 w-2.5 shrink-0" /> Holiday</span>;
                } else if (leave) {
                  cellStyle =
                    leave.status === "Approved"
                      ? "bg-purple-50 dark:bg-purple-500/15 border-purple-300 dark:border-purple-500/40 text-purple-800 dark:text-purple-300"
                      : "bg-orange-50 dark:bg-orange-500/15 border-orange-300 dark:border-orange-500/40 text-orange-800 dark:text-orange-300";
                  badge = <span className="text-[10px] font-bold truncate">{leave.type} ({leave.status})</span>;
                } else if (att) {
                  if (att.status === "Present" || att.status === "In Progress") {
                    cellStyle = "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300";
                    badge = <span className="text-[10px] font-bold flex items-center gap-0.5"><CheckCircle className="h-2.5 w-2.5" /> {att.status === "In Progress" ? "Active" : "Present"}</span>;
                  } else if (att.status === "Half Day") {
                    cellStyle = "bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/40 text-amber-800 dark:text-amber-300";
                    badge = <span className="text-[10px] font-bold">Half Day</span>;
                  } else if (att.status === "Absent") {
                    cellStyle = "bg-rose-50 dark:bg-rose-500/15 border-rose-300 dark:border-rose-500/40 text-rose-800 dark:text-rose-300";
                    badge = <span className="text-[10px] font-bold flex items-center gap-0.5"><AlertCircle className="h-2.5 w-2.5" /> Absent</span>;
                  }
                } else if (isPast && isSunday) {
                  badge = <span className="text-[10px] text-slate-400">Week Off</span>;
                }

                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setViewingRecord({ date: formattedDate, data: { att, leave, holiday } })}
                    className={`p-2 sm:p-3 min-h-[70px] rounded-xl border text-left flex flex-col justify-between transition-all hover:scale-[1.02] cursor-pointer ${cellStyle} ${isToday ? "ring-2 ring-blue-500" : ""}`}
                  >
                    <span className="text-xs sm:text-sm font-bold">{day}</span>
                    {badge}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Selected Day Details */}
        {viewingRecord && (
          <div className="mt-6 p-4 rounded-2xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Selected Date: {viewingRecord.date}
              </p>
              {viewingRecord.data.holiday && (
                <p className="text-sm font-semibold text-teal-700 dark:text-teal-300 mt-1">
                  Holiday: {viewingRecord.data.holiday.name} ({viewingRecord.data.holiday.type})
                </p>
              )}
              {viewingRecord.data.leave && (
                <p className="text-sm font-semibold text-purple-700 dark:text-purple-300 mt-1">
                  Leave: {viewingRecord.data.leave.type} — {viewingRecord.data.leave.status} ({viewingRecord.data.leave.reason})
                </p>
              )}
              {viewingRecord.data.att ? (
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-1 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-blue-500" />
                  Status: {viewingRecord.data.att.status}
                  {viewingRecord.data.att.punchIn?.time && (
                    <span>
                      | In: {new Date(viewingRecord.data.att.punchIn.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  )}
                  {viewingRecord.data.att.punchOut?.time && (
                    <span>
                      | Out: {new Date(viewingRecord.data.att.punchOut.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  )}
                </p>
              ) : (
                !viewingRecord.data.holiday &&
                !viewingRecord.data.leave && (
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    No punch record logged for this date.
                  </p>
                )
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
