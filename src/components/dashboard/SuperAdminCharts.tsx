"use client";

import { useState } from "react";
import { BarChart3, PieChart, TrendingUp } from "lucide-react";

export interface DailyTrendItem {
  date: string;
  label: string;
  present: number;
  halfDay: number;
  absent: number;
}

export interface WorkforceBreakdown {
  present: number;
  halfDay: number;
  onLeave: number;
  notPunched: number;
}

interface SuperAdminChartsProps {
  trend: DailyTrendItem[];
  breakdown: WorkforceBreakdown;
  totalStaff: number;
}

export default function SuperAdminCharts({
  trend,
  breakdown,
  totalStaff,
}: SuperAdminChartsProps) {
  const [chartMode, setChartMode] = useState<"area" | "bars">("area");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hoveredSeg, setHoveredSeg] = useState<string | null>(null);

  const maxDayTotal = Math.max(
    2,
    ...trend.map((d) => d.present + d.halfDay + d.absent)
  );

  // Build smooth SVG Area path for Present + Half Day
  const svgW = 560;
  const svgH = 190;
  const padX = 22;
  const padTop = 18;
  const padBottom = 14;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padTop - padBottom;

  const points = trend.map((d, i) => {
    const x =
      trend.length > 1
        ? padX + (i / (trend.length - 1)) * plotW
        : padX + plotW / 2;
    const val = d.present + d.halfDay * 0.5;
    const y = padTop + plotH - (val / maxDayTotal) * plotH;
    return { x, y, val, d };
  });

  const buildSmoothPath = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return "";
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
    let path = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx = (p0.x + p1.x) / 2;
      path += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return path;
  };

  const linePath = buildSmoothPath(points);
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x} ${padTop + plotH} L ${points[0].x} ${padTop + plotH} Z`
      : "";

  // Unique integer Y-axis grid ticks
  const yTickValues =
    maxDayTotal <= 4
      ? Array.from({ length: maxDayTotal + 1 }, (_, i) => i)
      : [
          0,
          Math.round(maxDayTotal * 0.25),
          Math.round(maxDayTotal * 0.5),
          Math.round(maxDayTotal * 0.75),
          maxDayTotal,
        ];
  const uniqueYTicks = Array.from(new Set(yTickValues));

  // Donut segments with gradients
  const segments = [
    {
      key: "present",
      label: "Present / Active",
      value: breakdown.present,
      gradId: "gradPresent",
      from: "#34d399",
      to: "#059669",
      dot: "bg-emerald-400",
      glow: "rgba(16,185,129,0.45)",
    },
    {
      key: "halfDay",
      label: "Half Day",
      value: breakdown.halfDay,
      gradId: "gradHalf",
      from: "#fbbf24",
      to: "#d97706",
      dot: "bg-amber-400",
      glow: "rgba(245,158,11,0.45)",
    },
    {
      key: "onLeave",
      label: "On Leave",
      value: breakdown.onLeave,
      gradId: "gradLeave",
      from: "#a78bfa",
      to: "#7c3aed",
      dot: "bg-purple-400",
      glow: "rgba(139,92,246,0.45)",
    },
    {
      key: "notPunched",
      label: "Not Punched",
      value: breakdown.notPunched,
      gradId: "gradPending",
      from: "#64748b",
      to: "#475569",
      dot: "bg-slate-400",
      glow: "rgba(100,116,139,0.35)",
    },
  ];

  const donutTotal = Math.max(
    1,
    segments.reduce((acc, s) => acc + s.value, 0)
  );
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  const activeSeg = segments.find((s) => s.key === hoveredSeg) || null;
  const attendancePct =
    totalStaff > 0
      ? Math.round(((breakdown.present + breakdown.halfDay * 0.5) / totalStaff) * 100)
      : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* 7-Day Attendance Trend */}
      <div className="lg:col-span-2 relative overflow-hidden rounded-2xl bg-white/75 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200/70 dark:border-white/10 p-6 shadow-sm">
        <div className="absolute -top-20 -right-20 h-52 w-52 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-emerald-500" />
              7-Day Attendance Trend
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Daily staff presence &amp; shift activity across the last 7 days
            </p>
          </div>

          {/* Chart Mode Toggle */}
          <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1 border border-slate-200 dark:border-white/10 self-start">
            <button
              type="button"
              onClick={() => setChartMode("area")}
              className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                chartMode === "area"
                  ? "bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" /> Area
            </button>
            <button
              type="button"
              onClick={() => setChartMode("bars")}
              className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                chartMode === "bars"
                  ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" /> Bars
            </button>
          </div>
        </div>

        {chartMode === "area" ? (
          <div className="relative z-10">
            <div className="relative w-full h-56 pl-6">
              {/* Y-Axis Labels (HTML so text never stretches on mobile) */}
              <div className="absolute left-0 top-0 bottom-0 w-6 pointer-events-none">
                {uniqueYTicks.map((val) => {
                  const topPct = ((padTop + plotH - (val / maxDayTotal) * plotH) / svgH) * 100;
                  return (
                    <span
                      key={val}
                      style={{ top: `${topPct}%` }}
                      className="absolute right-1.5 -translate-y-1/2 text-[10px] font-semibold text-slate-400 dark:text-slate-500"
                    >
                      {val}
                    </span>
                  );
                })}
              </div>

              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-full overflow-visible"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.45" />
                    <stop offset="65%" stopColor="#06b6d4" stopOpacity="0.14" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                  </linearGradient>
                  <linearGradient id="lineStroke" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#06b6d4" />
                    <stop offset="50%" stopColor="#10b981" />
                    <stop offset="100%" stopColor="#34d399" />
                  </linearGradient>
                  <filter id="glowLine" x="-10%" y="-20%" width="120%" height="140%">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* Horizontal Gridlines */}
                {uniqueYTicks.map((val) => {
                  const y = padTop + plotH - (val / maxDayTotal) * plotH;
                  return (
                    <line
                      key={val}
                      x1={padX}
                      y1={y}
                      x2={svgW - padX}
                      y2={y}
                      stroke="currentColor"
                      strokeDasharray="4 4"
                      className="text-slate-200 dark:text-slate-800"
                    />
                  );
                })}

                {/* Area & Glowing Line */}
                <path d={areaPath} fill="url(#areaFill)" />
                <path
                  d={linePath}
                  fill="none"
                  stroke="url(#lineStroke)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  filter="url(#glowLine)"
                />

                {/* Vertical hover guideline */}
                {hoveredIdx !== null && points[hoveredIdx] && (
                  <line
                    x1={points[hoveredIdx].x}
                    y1={padTop}
                    x2={points[hoveredIdx].x}
                    y2={padTop + plotH}
                    stroke="#34d399"
                    strokeWidth="1.5"
                    strokeDasharray="3 3"
                    vectorEffect="non-scaling-stroke"
                    opacity="0.7"
                  />
                )}
              </svg>

              {/* HTML Circular Data Points & Touch/Hover Targets */}
              {points.map((pt, i) => {
                const isHovered = hoveredIdx === i;
                const leftPct = (pt.x / svgW) * 100;
                const topPct = (pt.y / svgH) * 100;
                return (
                  <button
                    key={pt.d.date}
                    type="button"
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => setHoveredIdx(isHovered ? null : i)}
                    style={{ left: `calc(1.5rem + (100% - 1.5rem) * ${leftPct / 100})` }}
                    className="absolute top-0 bottom-0 w-10 -translate-x-1/2 cursor-pointer focus:outline-none"
                    aria-label={`${pt.d.label} attendance`}
                  >
                    <span
                      style={{ top: `${topPct}%` }}
                      className={`absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-emerald-500 transition-all duration-150 ${
                        isHovered
                          ? "h-3.5 w-3.5 ring-4 ring-emerald-500/30"
                          : "h-2.5 w-2.5"
                      }`}
                    />
                  </button>
                );
              })}

              {/* Edge-Aware Floating Tooltip */}
              {hoveredIdx !== null && points[hoveredIdx] && (() => {
                const isLeftEdge = hoveredIdx <= 1;
                const isRightEdge = hoveredIdx >= points.length - 2;
                const leftPct = (points[hoveredIdx].x / svgW) * 100;
                const topPct = Math.max(22, (points[hoveredIdx].y / svgH) * 100 - 10);
                return (
                  <div
                    style={{
                      top: `${topPct}%`,
                      ...(isRightEdge
                        ? { right: "0px" }
                        : isLeftEdge
                        ? { left: "1.5rem" }
                        : { left: `calc(1.5rem + (100% - 1.5rem) * ${leftPct / 100})`, transform: "translate(-50%, -100%)" }),
                    }}
                    className={`absolute ${
                      isLeftEdge || isRightEdge ? "-translate-y-full" : ""
                    } z-20 px-3 py-2 rounded-xl bg-slate-900/95 dark:bg-slate-800/95 text-white text-[11px] font-semibold shadow-xl border border-white/10 pointer-events-none whitespace-nowrap backdrop-blur-md`}
                  >
                    <div className="text-slate-300 font-bold mb-0.5">
                      {points[hoveredIdx].d.label} ({points[hoveredIdx].d.date})
                    </div>
                    <div className="text-emerald-400">
                      Present: {points[hoveredIdx].d.present}
                    </div>
                    <div className="text-amber-400">
                      Half Day: {points[hoveredIdx].d.halfDay}
                    </div>
                    <div className="text-rose-400">
                      Absent: {points[hoveredIdx].d.absent}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* X-Axis Labels */}
            <div className="flex items-center justify-between pl-6 pr-2 pt-2">
              {trend.map((day, idx) => (
                <div
                  key={day.date}
                  className={`text-[11px] font-semibold transition-colors ${
                    hoveredIdx === idx
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {day.label}
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* Sleek Stacked Bars View with Pill Tracks */
          <div className="relative z-10">
            <div className="h-56 flex items-end justify-between gap-2 sm:gap-4 pt-6 pb-2 px-2">
              {trend.map((day, idx) => {
                const total = day.present + day.halfDay + day.absent;
                const presentH = Math.round((day.present / maxDayTotal) * 100);
                const halfH = Math.round((day.halfDay / maxDayTotal) * 100);
                const absentH = Math.round((day.absent / maxDayTotal) * 100);
                const isLeftEdge = idx <= 1;
                const isRightEdge = idx >= trend.length - 2;

                return (
                  <div
                    key={day.date}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => setHoveredIdx(hoveredIdx === idx ? null : idx)}
                    className="flex-1 flex flex-col items-center h-full justify-end group relative cursor-pointer"
                  >
                    {hoveredIdx === idx && (
                      <div
                        className={`absolute -top-2 -translate-y-full z-20 px-3 py-2 rounded-xl bg-slate-900/95 text-white text-[11px] font-semibold shadow-xl whitespace-nowrap pointer-events-none border border-white/10 ${
                          isRightEdge
                            ? "right-0"
                            : isLeftEdge
                            ? "left-0"
                            : "left-1/2 -translate-x-1/2"
                        }`}
                      >
                        <div className="text-slate-300 font-bold mb-0.5">{day.date}</div>
                        <div className="text-emerald-400">Present: {day.present}</div>
                        <div className="text-amber-400">Half Day: {day.halfDay}</div>
                        <div className="text-rose-400">Absent: {day.absent}</div>
                      </div>
                    )}

                    <div className="w-full max-w-[36px] h-full rounded-xl bg-slate-100/80 dark:bg-slate-800/40 border border-slate-200/50 dark:border-white/5 p-1 flex flex-col justify-end gap-1 overflow-hidden">
                      {total > 0 && (
                        <>
                          {day.absent > 0 && (
                            <div
                              style={{ height: `${Math.max(10, absentH)}%` }}
                              className="w-full bg-gradient-to-t from-rose-600 to-rose-400 rounded-md shadow-sm"
                            />
                          )}
                          {day.halfDay > 0 && (
                            <div
                              style={{ height: `${Math.max(10, halfH)}%` }}
                              className="w-full bg-gradient-to-t from-amber-600 to-amber-400 rounded-md shadow-sm"
                            />
                          )}
                          {day.present > 0 && (
                            <div
                              style={{ height: `${Math.max(12, presentH)}%` }}
                              className="w-full bg-gradient-to-t from-emerald-600 to-emerald-400 rounded-md shadow-sm"
                            />
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between gap-2 sm:gap-4 pt-2 px-2">
              {trend.map((day) => (
                <div
                  key={day.date}
                  className="flex-1 text-center text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate"
                >
                  {day.label}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Glowing Interactive Donut Chart */}
      <div className="relative overflow-hidden rounded-2xl bg-white/75 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200/70 dark:border-white/10 p-6 shadow-sm flex flex-col justify-between">
        <div className="absolute -bottom-20 -left-20 h-48 w-48 rounded-full bg-purple-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <PieChart className="h-5 w-5 text-purple-500" />
              Today&apos;s Status
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Live workforce distribution
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            {attendancePct}% Active
          </span>
        </div>

        <div className="relative z-10 my-4 flex items-center justify-center">
          <svg width="164" height="164" viewBox="0 0 164 164" className="-rotate-90">
            <defs>
              {segments.map((seg) => (
                <linearGradient key={seg.gradId} id={seg.gradId} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor={seg.from} />
                  <stop offset="100%" stopColor={seg.to} />
                </linearGradient>
              ))}
            </defs>
            <circle
              cx="82"
              cy="82"
              r={radius}
              fill="transparent"
              stroke="currentColor"
              strokeWidth="16"
              className="text-slate-200/70 dark:text-slate-800/80"
            />
            {segments.map((seg) => {
              if (seg.value === 0) return null;
              const percent = seg.value / donutTotal;
              const dashArray = `${percent * circumference} ${circumference}`;
              const dashOffset = -cumulativePercent * circumference;
              cumulativePercent += percent;
              const isSegHovered = hoveredSeg === seg.key;
              return (
                <circle
                  key={seg.key}
                  cx="82"
                  cy="82"
                  r={radius}
                  fill="transparent"
                  stroke={`url(#${seg.gradId})`}
                  strokeWidth={isSegHovered ? 20 : 16}
                  strokeDasharray={dashArray}
                  strokeDashoffset={dashOffset}
                  onMouseEnter={() => setHoveredSeg(seg.key)}
                  onMouseLeave={() => setHoveredSeg(null)}
                  style={{
                    filter: isSegHovered ? `drop-shadow(0 0 8px ${seg.glow})` : "none",
                  }}
                  className="transition-all duration-200 cursor-pointer"
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
            <span className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {activeSeg ? activeSeg.value : totalStaff}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate max-w-[90px]">
              {activeSeg ? activeSeg.label : "Total Staff"}
            </span>
          </div>
        </div>

        <div className="relative z-10 space-y-1.5">
          {segments.map((seg) => {
            const pct = totalStaff > 0 ? Math.round((seg.value / donutTotal) * 100) : 0;
            const isSegHovered = hoveredSeg === seg.key;
            return (
              <div
                key={seg.key}
                onMouseEnter={() => setHoveredSeg(seg.key)}
                onMouseLeave={() => setHoveredSeg(null)}
                className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs transition-colors cursor-pointer ${
                  isSegHovered
                    ? "bg-slate-100 dark:bg-white/10"
                    : "hover:bg-slate-50 dark:hover:bg-white/5"
                }`}
              >
                <span className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300">
                  <span className={`h-2.5 w-2.5 rounded-full ${seg.dot}`} />
                  {seg.label}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-slate-400">
                    {pct}%
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white w-5 text-right">
                    {seg.value}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
