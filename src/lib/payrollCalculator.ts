// Pure, database-free payroll and attendance calculation helpers.
// Used by payrollEngine.ts, adjust/route.ts, and automated unit tests.

export interface AttendanceInput {
  date: string; // YYYY-MM-DD
  status: string;
  punchIn?: { time?: Date | string | null } | null;
  punchOut?: { time?: Date | string | null } | null;
}

export interface LeaveInput {
  date: string; // YYYY-MM-DD
  type: string;
}

export interface HolidayInput {
  dateString: string; // YYYY-MM-DD
}

export interface AdjustmentInput {
  type?: string;
  amount: number;
}

export interface SalaryConfigInput {
  dailyRate: number;
  overtimeRate: number;
  monthlyFixedSalary: number;
  standardShiftHours: number;
}

export interface PayrollMetricsOutput {
  totalPresentDays: number;
  totalAbsentDays: number;
  totalWorkingHours: number;
  averageWorkingDays: number;
  overtimeHours: number;
  dailyRate: number;
  overtimeRate: number;
  baseCalculatedEarnings: number;
  overtimeEarnings: number;
  absentPenaltyDeductions: number;
  netPayableAmount: number;
  approvedLeavesCount: number;
  paidLeaveDays: number;
  lwpDays: number;
  publicHolidayDays: number;
}

/**
 * Computes total duration (clamped 0..24h), base shift hours (capped at standardShiftHours),
 * and overtime hours from punchIn/punchOut timestamps.
 */
export function calculateShiftHours(
  punchInTime: Date | string | null | undefined,
  punchOutTime: Date | string | null | undefined,
  standardShiftHours: number
): { rawHours: number; baseHours: number; overtimeHours: number } {
  if (!punchInTime || !punchOutTime) {
    return { rawHours: 0, baseHours: 0, overtimeHours: 0 };
  }

  const pin = new Date(punchInTime).getTime();
  const pout = new Date(punchOutTime).getTime();
  if (Number.isNaN(pin) || Number.isNaN(pout) || pout <= pin) {
    return { rawHours: 0, baseHours: 0, overtimeHours: 0 };
  }

  const rawHours = Math.max(0, Math.min((pout - pin) / (1000 * 60 * 60), 24));
  const baseHours = Math.min(rawHours, standardShiftHours);
  const overtimeHours = rawHours > standardShiftHours ? rawHours - standardShiftHours : 0;

  return { rawHours, baseHours, overtimeHours };
}

/**
 * Ensures PENALTY adjustments are always stored as negative amounts so they deduct from pay.
 */
export function normalizeAdjustmentAmount(type: string, rawAmount: number): number {
  return type === "PENALTY" ? -Math.abs(rawAmount) : rawAmount;
}

/**
 * Pure payroll calculation engine for a single employee over one month.
 */
export function computePayrollMetrics(params: {
  attendanceRecords: AttendanceInput[];
  approvedLeaves: LeaveInput[];
  activeHolidays: HolidayInput[];
  salaryConfig: SalaryConfigInput;
  adjustments: AdjustmentInput[];
  todayIST: string;
}): PayrollMetricsOutput {
  const {
    attendanceRecords,
    approvedLeaves,
    activeHolidays,
    salaryConfig,
    adjustments,
    todayIST,
  } = params;

  const {
    dailyRate: rawDailyRate,
    overtimeRate,
    monthlyFixedSalary,
    standardShiftHours,
  } = salaryConfig;

  const dailyRate =
    rawDailyRate > 0
      ? rawDailyRate
      : monthlyFixedSalary > 0
      ? Number((monthlyFixedSalary / 30).toFixed(2))
      : 0;

  const approvedLeavesCount = approvedLeaves.length;
  const paidLeaveRecords = approvedLeaves.filter((l) => l.type !== "LWP");
  const lwpRecords = approvedLeaves.filter((l) => l.type === "LWP");

  const paidLeaveDays = paidLeaveRecords.length;
  const lwpDays = lwpRecords.length;

  let totalPresentDays = 0;
  let totalAbsentDays = 0;
  let totalWorkingHours = 0;
  let totalOvertimeHours = 0;

  for (const record of attendanceRecords) {
    if (record.status === "Present" || record.status === "In Progress") {
      if (record.status === "Present") {
        totalPresentDays += 1;
      }
      const { baseHours, overtimeHours } = calculateShiftHours(
        record.punchIn?.time,
        record.punchOut?.time,
        standardShiftHours
      );
      totalWorkingHours += baseHours;
      totalOvertimeHours += overtimeHours;
    } else if (record.status === "Half Day") {
      totalPresentDays += 0.5;
      const halfShiftHours = standardShiftHours / 2;
      if (record.punchIn?.time && record.punchOut?.time) {
        const { baseHours } = calculateShiftHours(
          record.punchIn.time,
          record.punchOut.time,
          standardShiftHours
        );
        totalWorkingHours += baseHours;
      } else {
        totalWorkingHours += halfShiftHours;
      }
    } else if (record.status === "Absent") {
      const isHoliday = activeHolidays.some((h) => h.dateString === record.date);
      if (!isHoliday) {
        totalAbsentDays += 1;
      }
    }
  }

  // Credit active public holidays on or before todayIST where employee neither worked nor took paid leave
  const paidLeaveDates = new Set(paidLeaveRecords.map((l) => l.date));
  let publicHolidayDays = 0;
  for (const holiday of activeHolidays) {
    if (holiday.dateString > todayIST) continue;
    const workedOnHoliday = attendanceRecords.some(
      (r) =>
        r.date === holiday.dateString &&
        (r.status === "Present" || r.status === "In Progress")
    );
    const hasPaidLeaveOnHoliday = paidLeaveDates.has(holiday.dateString);
    if (!workedOnHoliday && !hasPaidLeaveOnHoliday) {
      publicHolidayDays += 1;
    }
  }

  if (paidLeaveDays > 0) {
    totalWorkingHours += paidLeaveDays * standardShiftHours;
  }
  if (publicHolidayDays > 0) {
    totalWorkingHours += publicHolidayDays * standardShiftHours;
  }

  totalWorkingHours = Number(totalWorkingHours.toFixed(2));
  totalOvertimeHours = Number(totalOvertimeHours.toFixed(2));

  const averageWorkingDays = Number((totalWorkingHours / standardShiftHours).toFixed(2));
  const baseCalculatedEarnings = Number((averageWorkingDays * dailyRate).toFixed(2));
  const overtimeEarnings = Number((totalOvertimeHours * overtimeRate).toFixed(2));

  let absentPenaltyDeductions = 0;
  if (monthlyFixedSalary > 0 && totalAbsentDays > 0) {
    const dailyEquivalent = monthlyFixedSalary / 30;
    absentPenaltyDeductions = Number((totalAbsentDays * dailyEquivalent).toFixed(2));
  }

  const totalAdjustments = adjustments.reduce(
    (acc, adj) => acc + (adj.amount || 0),
    0
  );

  const rawNetPayable =
    baseCalculatedEarnings + overtimeEarnings - absentPenaltyDeductions + totalAdjustments;
  const netPayableAmount = Math.max(0, Number(rawNetPayable.toFixed(2)));

  return {
    totalPresentDays,
    totalAbsentDays,
    totalWorkingHours,
    averageWorkingDays,
    overtimeHours: totalOvertimeHours,
    dailyRate,
    overtimeRate,
    baseCalculatedEarnings,
    overtimeEarnings,
    absentPenaltyDeductions,
    netPayableAmount,
    approvedLeavesCount,
    paidLeaveDays,
    lwpDays,
    publicHolidayDays,
  };
}
