import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateShiftHours,
  normalizeAdjustmentAmount,
  computePayrollMetrics,
} from "../src/lib/payrollCalculator.ts";

test("calculateShiftHours: standard 9-hour shift produces 0 overtime", () => {
  const res = calculateShiftHours(
    "2026-12-10T09:00:00+05:30",
    "2026-12-10T18:00:00+05:30",
    9
  );
  assert.equal(res.rawHours, 9);
  assert.equal(res.baseHours, 9);
  assert.equal(res.overtimeHours, 0);
});

test("calculateShiftHours: 11-hour shift caps baseHours at 9 and puts 2h in overtime", () => {
  const res = calculateShiftHours(
    "2026-12-10T09:00:00+05:30",
    "2026-12-10T20:00:00+05:30",
    9
  );
  assert.equal(res.rawHours, 11);
  assert.equal(res.baseHours, 9);
  assert.equal(res.overtimeHours, 2);
});

test("calculateShiftHours: cross-day night shift (10 PM to 7 AM) equals 9h", () => {
  const res = calculateShiftHours(
    "2026-12-10T22:00:00+05:30",
    "2026-12-11T07:00:00+05:30",
    9
  );
  assert.equal(res.rawHours, 9);
  assert.equal(res.baseHours, 9);
  assert.equal(res.overtimeHours, 0);
});

test("calculateShiftHours: clamps anomalous >24h duration to 24h", () => {
  const res = calculateShiftHours(
    "2026-12-10T09:00:00+05:30",
    "2026-12-12T15:00:00+05:30",
    9
  );
  assert.equal(res.rawHours, 24);
  assert.equal(res.baseHours, 9);
  assert.equal(res.overtimeHours, 15);
});

test("normalizeAdjustmentAmount: PENALTY always becomes negative, BONUS stays positive", () => {
  assert.equal(normalizeAdjustmentAmount("PENALTY", 500), -500);
  assert.equal(normalizeAdjustmentAmount("PENALTY", -500), -500);
  assert.equal(normalizeAdjustmentAmount("BONUS", 500), 500);
  assert.equal(normalizeAdjustmentAmount("ALLOWANCE", 250), 250);
});

test("computePayrollMetrics: does NOT double-count overtime in base earnings", () => {
  const res = computePayrollMetrics({
    attendanceRecords: [
      {
        date: "2026-12-10",
        status: "Present",
        punchIn: { time: "2026-12-10T09:00:00+05:30" },
        punchOut: { time: "2026-12-10T20:00:00+05:30" }, // 11h = 9h base + 2h OT
      },
    ],
    approvedLeaves: [],
    activeHolidays: [],
    salaryConfig: {
      dailyRate: 900,
      overtimeRate: 150,
      monthlyFixedSalary: 0,
      standardShiftHours: 9,
    },
    adjustments: [],
    todayIST: "2026-12-16",
  });

  assert.equal(res.totalPresentDays, 1);
  assert.equal(res.totalWorkingHours, 9);
  assert.equal(res.averageWorkingDays, 1);
  assert.equal(res.overtimeHours, 2);
  assert.equal(res.baseCalculatedEarnings, 900);
  assert.equal(res.overtimeEarnings, 300);
  assert.equal(res.netPayableAmount, 1200);
});

test("computePayrollMetrics: salaried staff (dailyRate=0, monthlyFixedSalary=30000) computes dailyRate=1000 and deducts absent penalty", () => {
  const res = computePayrollMetrics({
    attendanceRecords: [
      {
        date: "2026-12-10",
        status: "Present",
        punchIn: { time: "2026-12-10T09:00:00+05:30" },
        punchOut: { time: "2026-12-10T18:00:00+05:30" },
      },
      {
        date: "2026-12-11",
        status: "Absent",
      },
    ],
    approvedLeaves: [],
    activeHolidays: [],
    salaryConfig: {
      dailyRate: 0,
      overtimeRate: 0,
      monthlyFixedSalary: 30000,
      standardShiftHours: 9,
    },
    adjustments: [],
    todayIST: "2026-12-16",
  });

  assert.equal(res.dailyRate, 1000);
  assert.equal(res.totalAbsentDays, 1);
  assert.equal(res.baseCalculatedEarnings, 1000);
  assert.equal(res.absentPenaltyDeductions, 1000);
  assert.equal(res.netPayableAmount, 0);
});

test("computePayrollMetrics: public holidays ignore future dates, do not double-credit with Paid Leave, and waive Absent", () => {
  const res = computePayrollMetrics({
    attendanceRecords: [
      { date: "2026-12-05", status: "Absent" }, // On past holiday -> not penalized
    ],
    approvedLeaves: [
      { date: "2026-12-10", type: "CL" }, // Paid leave on past holiday -> only 1 day credited, not 2
      { date: "2026-12-12", type: "LWP" }, // Unpaid leave -> 0 hours credited
    ],
    activeHolidays: [
      { dateString: "2026-12-05" }, // Past holiday, didn't work -> +9h
      { dateString: "2026-12-10" }, // Past holiday, already has CL -> not double-credited
      { dateString: "2026-12-25" }, // Future holiday (> todayIST) -> 0h
    ],
    salaryConfig: {
      dailyRate: 800,
      overtimeRate: 120,
      monthlyFixedSalary: 0,
      standardShiftHours: 9,
    },
    adjustments: [{ type: "PENALTY", amount: -200 }],
    todayIST: "2026-12-16",
  });

  assert.equal(res.totalAbsentDays, 0);
  assert.equal(res.paidLeaveDays, 1);
  assert.equal(res.lwpDays, 1);
  assert.equal(res.publicHolidayDays, 1); // Only 2026-12-05
  assert.equal(res.totalWorkingHours, 18); // 9h (CL) + 9h (holiday)
  assert.equal(res.averageWorkingDays, 2);
  assert.equal(res.baseCalculatedEarnings, 1600);
  assert.equal(res.netPayableAmount, 1400); // 1600 - 200
});
