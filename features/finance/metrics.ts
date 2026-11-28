import type { Project, RevenueGoals, WorkArea, WorkEntry } from "@/types/domain";
import { WORK_AREAS } from "./constants";

/*
 * Revenue math, ported from the Painel Freelance with its definitions kept:
 * - Invoiced ("Faturado") = every entry, paid or not.
 * - Received ("Recebido") = paid entries.
 * - Unpaid entries are "to receive" (date today or earlier) or "upcoming" (future date).
 * All dates are local calendar dates (YYYY-MM-DD); the panel's UTC/local mix is not carried over.
 */

export type PayState = "paid" | "due" | "upcoming";
export type GoalScope = WorkArea | "all";

export function localToday(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function payState(entry: Pick<WorkEntry, "paid" | "date">, today = localToday()): PayState {
  if (entry.paid) {
    return "paid";
  }

  return entry.date > today ? "upcoming" : "due";
}

export type Totals = { invoiced: number; received: number; due: number; upcoming: number; count: number; dueCount: number; upcomingCount: number };

export function totals(entries: WorkEntry[], today = localToday()): Totals {
  const result: Totals = { invoiced: 0, received: 0, due: 0, upcoming: 0, count: entries.length, dueCount: 0, upcomingCount: 0 };

  for (const entry of entries) {
    result.invoiced += entry.amount;
    const state = payState(entry, today);

    if (state === "paid") {
      result.received += entry.amount;
    } else if (state === "due") {
      result.due += entry.amount;
      result.dueCount += 1;
    } else {
      result.upcoming += entry.amount;
      result.upcomingCount += 1;
    }
  }

  return result;
}

export const monthKey = (date: string) => date.slice(0, 7);
export const yearKey = (date: string) => date.slice(0, 4);

export function monthsBetween(startMonth: string, endMonth: string) {
  const months: string[] = [];
  let [year, month] = startMonth.split("-").map(Number);
  const [endYear, endMonthNumber] = endMonth.split("-").map(Number);

  while (year < endYear || (year === endYear && month <= endMonthNumber)) {
    months.push(`${year}-${String(month).padStart(2, "0")}`);
    month += 1;

    if (month > 12) {
      month = 1;
      year += 1;
    }
  }

  return months;
}

export type Bucket = {
  key: string;
  /** Per area: paid amount and unpaid amount (due + upcoming). */
  areas: Record<WorkArea, { paid: number; unpaid: number }>;
  total: number;
  paid: number;
  unpaid: number;
};

function emptyAreas() {
  return Object.fromEntries(WORK_AREAS.map((area) => [area.key, { paid: 0, unpaid: 0 }])) as Bucket["areas"];
}

export type RangeSelection = "all" | "by-year" | string; // a year like "2026"

/**
 * Bars for the revenue chart. Range rules follow the panel:
 * - "all": first entry month to max(last entry month, this month)
 * - a past year: Jan–Dec; the current year: Jan to max(last entry month that year, this month);
 *   a future year: Jan to its last entry
 * - "by-year": one bar per year
 */
export function buildBuckets(entries: WorkEntry[], range: RangeSelection, today = localToday()): Bucket[] {
  if (!entries.length) {
    return [];
  }

  const keyOf = range === "by-year" ? yearKey : monthKey;
  let keys: string[];

  if (range === "by-year") {
    const years = entries.map((entry) => Number(yearKey(entry.date)));
    keys = Array.from({ length: Math.max(...years) - Math.min(...years) + 1 }, (_, index) => String(Math.min(...years) + index));
  } else if (range === "all") {
    const sorted = entries.map((entry) => monthKey(entry.date)).sort();
    const last = [sorted[sorted.length - 1], monthKey(today)].sort()[1];
    keys = monthsBetween(sorted[0], last);
  } else {
    const inYear = entries.filter((entry) => yearKey(entry.date) === range).map((entry) => monthKey(entry.date)).sort();
    const currentYear = yearKey(today);
    let end = `${range}-12`;

    if (range === currentYear) {
      end = [inYear[inYear.length - 1] ?? monthKey(today), monthKey(today)].sort()[1];
    } else if (range > currentYear) {
      end = inYear[inYear.length - 1] ?? `${range}-01`;
    }

    keys = monthsBetween(`${range}-01`, end);
  }

  const buckets = new Map(keys.map((key) => [key, { key, areas: emptyAreas(), total: 0, paid: 0, unpaid: 0 } as Bucket]));

  for (const entry of entries) {
    const bucket = buckets.get(keyOf(entry.date));

    if (!bucket) {
      continue;
    }

    const area = bucket.areas[entry.area] ? entry.area : "outros";
    const slot = entry.paid ? "paid" : "unpaid";
    bucket.areas[area][slot] += entry.amount;
    bucket.total += entry.amount;
    bucket[slot] += entry.amount;
  }

  return keys.map((key) => buckets.get(key)!);
}

/** The next "nice" axis maximum (10^k × 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10). */
export function niceMax(value: number) {
  if (value <= 0) {
    return 100;
  }

  const power = 10 ** Math.floor(Math.log10(value));

  for (const step of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) {
    if (step * power >= value) {
      return step * power;
    }
  }

  return 10 * power;
}

export function goalForMonth(goals: RevenueGoals, month: string) {
  return goals.monthlyOverrides[month] ?? goals.monthlyDefault;
}

export function goalForYear(goals: RevenueGoals, year: string) {
  return goals.annualOverrides[year] ?? goals.annualDefault;
}

export function inScope(entry: WorkEntry, scope: GoalScope) {
  return scope === "all" || entry.area === scope;
}

/** Projects still able to bring in money: active (or proposed) budget minus what's already invoiced. */
export function projectPotential(projects: Project[], entries: WorkEntry[]) {
  let active = 0;
  let proposed = 0;

  for (const project of projects) {
    if (!project.budget || project.status === "archived" || project.status === "complete") {
      continue;
    }

    const invoiced = entries.filter((entry) => entry.projectId === project.id).reduce((sum, entry) => sum + entry.amount, 0);
    const remaining = Math.max(0, project.budget - invoiced);

    if (["draft", "proposal_sent", "proposal_approved"].includes(project.status)) {
      proposed += remaining;
    } else {
      active += remaining;
    }
  }

  return { active, proposed, total: active + proposed };
}

export function areaTotals(entries: WorkEntry[]) {
  const total = entries.reduce((sum, entry) => sum + entry.amount, 0);

  return WORK_AREAS.map((area) => {
    const value = entries.filter((entry) => (WORK_AREAS.some((item) => item.key === entry.area) ? entry.area : "outros") === area.key).reduce((sum, entry) => sum + entry.amount, 0);
    return { ...area, value, share: total ? value / total : 0 };
  })
    .filter((area) => area.value > 0)
    .sort((a, b) => b.value - a.value);
}

export function clientTotals(entries: WorkEntry[]) {
  const map = new Map<string, { id: string | null; name: string; value: number; count: number; last: string }>();

  for (const entry of entries) {
    const key = entry.clientId ?? "none";
    const current = map.get(key) ?? { id: entry.clientId, name: entry.clientName ?? "No client", value: 0, count: 0, last: "" };
    current.value += entry.amount;
    current.count += 1;
    current.last = entry.date > current.last ? entry.date : current.last;
    map.set(key, current);
  }

  return [...map.values()].sort((a, b) => b.value - a.value);
}

/** Linear projection of a year's total from what's invoiced so far (panel: total / months elapsed × 12). */
export function yearProjection(entries: WorkEntry[], year: string, today = localToday()) {
  const sum = entries.filter((entry) => yearKey(entry.date) === year).reduce((total, entry) => total + entry.amount, 0);

  if (year !== yearKey(today)) {
    return sum;
  }

  const monthsElapsed = Number(today.slice(5, 7));
  return (sum / monthsElapsed) * 12;
}

export function median(values: number[]) {
  if (!values.length) {
    return 0;
  }

  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export const euro = (value: number, digits = 0) =>
  "€" + value.toLocaleString("pt-PT", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const compactEuro = (value: number) => (value >= 1000 ? `€${(value / 1000).toLocaleString("pt-PT", { maximumFractionDigits: 1 })}k` : euro(value));

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function monthLabel(key: string, withYear = false) {
  const [year, month] = key.split("-");
  const name = MONTH_NAMES[Number(month) - 1];
  return withYear ? `${name} ${year}` : name;
}
