import type {
  ReportDay,
  ReportGroup,
  ReportSummary
} from "@/services/engine/adminAccess";
import { formatDay, formatShortDay } from "@/utils/adminFormat";

const YMD = /^\d{4}-\d{2}-\d{2}$/;

export interface DateWindow {
  from: string;
  to: string;
}

export interface ReportPreset extends DateWindow {
  id: string;
  label: string;
}

export interface PeriodDelta {
  label: string;
  tone: "up" | "down" | "flat";
}

export interface ReportRow {
  key: string;
  label: string;
  /** ISO date or name, used for sorting rather than the display label. */
  sortLabel: string;
  reservations: number;
  nights: number | null;
  value: number;
  share: number;
}

export interface TrendSeries {
  labels: string[];
  reservations: number[];
  value: number[];
  caption: string;
}

export type ReportChartSpec =
  | {
      kind: "trend";
      labels: string[];
      reservations: number[];
      value: number[];
    }
  | {
      kind: "bar";
      labels: string[];
      values: number[];
      metric: "money" | "count";
    }
  | { kind: "doughnut"; labels: string[]; values: number[]; colors: string[] };

export const STATUS_COLORS: Record<string, string> = {
  confirmed: "#627063",
  pending: "#c4a35a",
  completed: "#8f7340",
  cancelled: "#8a3b33"
};

export const SERIES_COLORS = [
  "#627063",
  "#c4a35a",
  "#8f7340",
  "#a89278",
  "#454c4b",
  "#d9d0c3"
];

export function ymd(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function parseYmd(value: string) {
  return new Date(`${value}T00:00:00`);
}

function isYmd(value: string) {
  return YMD.test(value);
}

function shiftDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function inclusiveDays(from: string, to: string) {
  const start = parseYmd(from).getTime();
  const end = parseYmd(to).getTime();
  return Math.round((end - start) / 86_400_000) + 1;
}

/** Presets the reports filter bar offers. `from`/`to` empty means all dates. */
export function reportPresets(today = new Date()): ReportPreset[] {
  const year = today.getFullYear();
  const month = today.getMonth();
  return [
    {
      id: "month",
      label: "This month",
      from: ymd(new Date(year, month, 1)),
      to: ymd(new Date(year, month + 1, 0))
    },
    {
      id: "last-month",
      label: "Last month",
      from: ymd(new Date(year, month - 1, 1)),
      to: ymd(new Date(year, month, 0))
    },
    {
      id: "30",
      label: "Last 30 days",
      from: ymd(shiftDays(today, -29)),
      to: ymd(today)
    },
    {
      id: "90",
      label: "Last 90 days",
      from: ymd(shiftDays(today, -89)),
      to: ymd(today)
    },
    {
      id: "year",
      label: "This year",
      from: ymd(new Date(year, 0, 1)),
      to: ymd(today)
    },
    { id: "all", label: "All dates", from: "", to: "" }
  ];
}

/** Equal-length window immediately before `from`. Null when the range is open. */
export function previousRange(from: string, to: string): DateWindow | null {
  if (!isYmd(from) || !isYmd(to) || to < from) return null;
  const days = inclusiveDays(from, to);
  const end = parseYmd(from);
  end.setDate(end.getDate() - 1);
  const start = new Date(end);
  start.setDate(start.getDate() - (days - 1));
  return { from: ymd(start), to: ymd(end) };
}

/**
 * Change versus the previous window.
 * A zero previous total is "New" — no invented percentage.
 * `invert` flips the colour for metrics where an increase is worse (cancellations).
 */
export function periodDelta(
  current: number,
  previous: number,
  invert = false
): PeriodDelta {
  if (!Number.isFinite(current) || !Number.isFinite(previous)) {
    return { label: "—", tone: "flat" };
  }
  if (previous === 0) {
    if (current === 0) return { label: "0%", tone: "flat" };
    return { label: "New", tone: invert ? "down" : "up" };
  }
  const pct = ((current - previous) / Math.abs(previous)) * 100;
  const rounded = Math.round(pct * 10) / 10;
  const text = Number.isInteger(rounded)
    ? `${rounded > 0 ? "+" : ""}${rounded}`
    : `${rounded > 0 ? "+" : ""}${rounded.toFixed(1)}`;
  let tone: PeriodDelta["tone"] =
    rounded === 0 ? "flat" : rounded > 0 ? "up" : "down";
  if (invert && tone !== "flat") tone = tone === "up" ? "down" : "up";
  return { label: `${text}%`, tone };
}

function asNumber(value: unknown) {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

export function reportRows(
  groups: ReportGroup[] | undefined,
  labelKey: string
): ReportRow[] {
  const rows = (groups ?? []).map((group, index) => {
    const label = String(group[labelKey] ?? "Unknown");
    return {
      key: `${labelKey}:${label}:${index}`,
      label,
      sortLabel: label.toLowerCase(),
      reservations: asNumber(group.reservations),
      nights: asNumber(group.nights),
      value: asNumber(group.value)
    };
  });
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  return rows.map(row => ({
    ...row,
    share: total > 0 ? (row.value / total) * 100 : 0
  }));
}

/** Days the summary actually returned. Zeros are not invented here. */
export function dayRows(days: ReportDay[] | undefined): ReportRow[] {
  const rows = (days ?? [])
    .filter(day => isYmd(String(day.date)))
    .map(day => ({
      key: day.date,
      label: formatDay(day.date),
      sortLabel: day.date,
      reservations: asNumber(day.reservations),
      nights: null,
      value: asNumber(day.value)
    }));
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  return rows.map(row => ({
    ...row,
    share: total > 0 ? (row.value / total) * 100 : 0
  }));
}

function eachDay(from: string, to: string) {
  const dates: string[] = [];
  const cursor = parseYmd(from);
  const end = parseYmd(to).getTime();
  const limit = inclusiveDays(from, to);
  while (cursor.getTime() <= end && dates.length < limit) {
    dates.push(ymd(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

function mondayKey(date: string) {
  const cursor = parseYmd(date);
  const weekday = cursor.getDay();
  const delta = weekday === 0 ? -6 : 1 - weekday;
  cursor.setDate(cursor.getDate() + delta);
  return ymd(cursor);
}

interface Bucket {
  date: string;
  reservations: number;
  value: number;
}

function bucket(
  days: Bucket[],
  keyOf: (date: string) => string,
  labelOf: (key: string) => string
) {
  const totals = new Map<string, { reservations: number; value: number }>();
  for (const day of days) {
    const key = keyOf(day.date);
    const current = totals.get(key) ?? { reservations: 0, value: 0 };
    current.reservations += day.reservations;
    current.value += day.value;
    totals.set(key, current);
  }
  const keys = [...totals.keys()].sort();
  return {
    labels: keys.map(labelOf),
    reservations: keys.map(key => totals.get(key)?.reservations ?? 0),
    value: keys.map(key => totals.get(key)?.value ?? 0)
  };
}

/**
 * Trend for the chart. Missing days inside a bounded range are zeros:
 * the summary only lists days that had a non-cancelled reservation.
 */
export function trendSeries(
  days: ReportDay[] | undefined,
  from?: string,
  to?: string
): TrendSeries {
  const returned = (days ?? [])
    .filter(day => isYmd(String(day.date)))
    .map(day => ({
      date: day.date,
      reservations: asNumber(day.reservations),
      value: asNumber(day.value)
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const start = from && isYmd(from) ? from : returned[0]?.date;
  const end = to && isYmd(to) ? to : returned[returned.length - 1]?.date;
  if (!start || !end || end < start) {
    return { labels: [], reservations: [], value: [], caption: "" };
  }

  const span = inclusiveDays(start, end);
  const byDate = new Map(returned.map(day => [day.date, day]));
  // Long open ranges stay on the days the API returned so we don't draw
  // hundreds of empty points that were never requested as a series.
  const filled: Bucket[] =
    span > 400
      ? returned
      : eachDay(start, end).map(
          date => byDate.get(date) ?? { date, reservations: 0, value: 0 }
        );

  const monthLabel = new Intl.DateTimeFormat("en-GB", {
    month: "short",
    year: "numeric"
  });

  if (filled.length > 140) {
    const series = bucket(
      filled,
      date => date.slice(0, 7),
      key => monthLabel.format(parseYmd(`${key}-01`))
    );
    return { ...series, caption: "Monthly totals" };
  }

  if (filled.length > 42) {
    const series = bucket(filled, mondayKey, key => formatShortDay(key));
    return { ...series, caption: "Weekly totals" };
  }

  return {
    labels: filled.map(day => formatShortDay(day.date)),
    reservations: filled.map(day => day.reservations),
    value: filled.map(day => day.value),
    caption: span > 400 ? "Days with reservations" : "Each day in the range"
  };
}

export function formatDecimal(value: number, digits = 1) {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits
  });
}

export function formatShare(value: number) {
  if (value <= 0) return "0%";
  if (value >= 99.5) return "100%";
  return value >= 10 ? `${Math.round(value)}%` : `${value.toFixed(1)}%`;
}

export function keptReservations(summary: ReportSummary | null) {
  if (!summary) return 0;
  return Math.max(0, summary.totals.reservations - summary.totals.cancelled);
}
