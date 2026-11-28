"use client";

import { useMemo, useState } from "react";
import { WORK_AREAS } from "@/features/finance/constants";
import { buildBuckets, compactEuro, euro, localToday, monthLabel, niceMax, payState, type Bucket, type RangeSelection } from "@/features/finance/metrics";
import { cn } from "@/lib/utils/cn";
import type { WorkEntry } from "@/types/domain";

const HEIGHT = 240;
const PAD = { top: 18, right: 8, bottom: 26, left: 44 };

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "h-7 rounded-full border px-3 text-xs font-medium transition-colors",
        active ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50"
      )}
    >
      {children}
    </button>
  );
}

function bucketLabel(key: string, range: RangeSelection, short = false) {
  if (range === "by-year") {
    return key;
  }

  return monthLabel(key, !short && range === "all");
}

/**
 * Stacked revenue bars by area. Solid = received, hatched = not paid yet (to receive or upcoming).
 * Hover a bar for the breakdown; click it to list that period's entries.
 */
export function RevenueChart({ entries, monthlyGoal }: { entries: WorkEntry[]; monthlyGoal?: number }) {
  const today = localToday();
  const years = useMemo(() => Array.from(new Set(entries.map((entry) => entry.date.slice(0, 4)))).sort(), [entries]);
  const [range, setRange] = useState<RangeSelection>(() => (years.includes(today.slice(0, 4)) ? today.slice(0, 4) : "all"));
  const [hover, setHover] = useState<number | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const buckets = useMemo(() => buildBuckets(entries, range, today), [entries, range, today]);
  const showGoal = Boolean(monthlyGoal) && range !== "by-year";
  const max = niceMax(Math.max(...buckets.map((bucket) => bucket.total), showGoal ? monthlyGoal! : 0, 1));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((step) => step * max);
  // Drawn at a fixed design width and scaled to fill the card; long ranges scroll sideways instead of squashing.
  const width = Math.max(760, buckets.length * 26 + PAD.left + PAD.right);
  const plotWidth = width - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const slot = buckets.length ? plotWidth / buckets.length : plotWidth;
  const barWidth = Math.min(36, Math.max(6, slot * 0.62));
  const y = (value: number) => PAD.top + plotHeight - (value / max) * plotHeight;
  const labelEvery = Math.ceil(buckets.length / 14);
  const showValues = buckets.length <= 14;
  const scopeTotal = buckets.reduce((sum, bucket) => sum + bucket.total, 0);
  const scopePaid = buckets.reduce((sum, bucket) => sum + bucket.paid, 0);
  const selectedEntries = selected
    ? entries.filter((entry) => (range === "by-year" ? entry.date.slice(0, 4) : entry.date.slice(0, 7)) === selected).sort((a, b) => (a.date < b.date ? 1 : -1))
    : [];

  if (!entries.length) {
    return <p className="rounded-2xl border border-dashed border-neutral-200 px-4 py-8 text-center text-sm text-neutral-500">No income yet. Add your first entry to see it here.</p>;
  }

  const hovered = hover !== null ? buckets[hover] : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Period">
        <Pill active={range === "all"} onClick={() => { setRange("all"); setSelected(null); }}>All</Pill>
        {years.map((year) => (
          <Pill key={year} active={range === year} onClick={() => { setRange(year); setSelected(null); }}>
            {year}
          </Pill>
        ))}
        <Pill active={range === "by-year"} onClick={() => { setRange("by-year"); setSelected(null); }}>By year</Pill>
      </div>

      <div className="relative overflow-x-auto rounded-2xl border border-neutral-200 bg-white p-3">
        <svg viewBox={`0 0 ${width} ${HEIGHT}`} width="100%" style={{ minWidth: Math.min(width, buckets.length * 26 + PAD.left + PAD.right > 760 ? width : 560) }} role="img" aria-label={`Revenue ${range === "by-year" ? "by year" : "by month"}: ${euro(scopeTotal)} total`} className="block max-w-none">
          <defs>
            {WORK_AREAS.map((area) => (
              <pattern key={area.key} id={`hatch-${area.key}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="6" height="6" fill={area.color} fillOpacity="0.18" />
                <line x1="0" y1="0" x2="0" y2="6" stroke={area.color} strokeWidth="2.5" />
              </pattern>
            ))}
          </defs>

          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke="#e5e7eb" strokeWidth="1" />
              <text x={PAD.left - 6} y={y(tick) + 3.5} textAnchor="end" fontSize="10" fill="#9ca3af" className="tabular-nums">
                {tick % 100 === 0 ? compactEuro(tick) : euro(tick)}
              </text>
            </g>
          ))}

          {showGoal ? (
            <g>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(monthlyGoal!)} y2={y(monthlyGoal!)} stroke="#111827" strokeWidth="1.5" strokeDasharray="4 4" />
              <text x={width - PAD.right} y={y(monthlyGoal!) - 4} textAnchor="end" fontSize="10" fill="#374151">
                Goal {compactEuro(monthlyGoal!)}
              </text>
            </g>
          ) : null}

          {buckets.map((bucket, index) => {
            const x = PAD.left + index * slot + (slot - barWidth) / 2;
            let cursor = bucket.total;
            const isSelected = selected === bucket.key;

            return (
              <g key={bucket.key}>
                <clipPath id={`bar-${bucket.key}`}>
                  <rect x={x} y={y(bucket.total)} width={barWidth} height={Math.max(0, y(0) - y(bucket.total))} rx="4" />
                </clipPath>
                <g clipPath={`url(#bar-${bucket.key})`} opacity={hover !== null && hover !== index ? 0.55 : 1}>
                  {WORK_AREAS.flatMap((area) => {
                    const values = bucket.areas[area.key];
                    return (["paid", "unpaid"] as const).map((part) => {
                      const value = values[part];

                      if (!value) {
                        return null;
                      }

                      const top = y(cursor);
                      cursor -= value;
                      const height = y(cursor) - top;

                      return (
                        <rect
                          key={`${area.key}-${part}`}
                          x={x}
                          y={top}
                          width={barWidth}
                          height={Math.max(0, height)}
                          fill={part === "paid" ? area.color : `url(#hatch-${area.key})`}
                          stroke="#ffffff"
                          strokeWidth="1"
                        />
                      );
                    });
                  })}
                </g>
                {isSelected ? <rect x={x - 2} y={y(bucket.total) - 2} width={barWidth + 4} height={y(0) - y(bucket.total) + 4} rx="5" fill="none" stroke="#111827" strokeWidth="1.5" /> : null}
                {showValues && bucket.total > 0 ? (
                  <text x={x + barWidth / 2} y={y(bucket.total) - 5} textAnchor="middle" fontSize="10" fill="#374151" className="tabular-nums">
                    {compactEuro(bucket.total)}
                  </text>
                ) : null}
                {index % labelEvery === 0 ? (
                  <text x={x + barWidth / 2} y={HEIGHT - 8} textAnchor="middle" fontSize="10" fill="#6b7280">
                    {bucketLabel(bucket.key, range, true)}
                    {range === "all" && bucket.key.endsWith("-01") ? ` ${bucket.key.slice(2, 4)}` : ""}
                  </text>
                ) : null}
                {/* Hit target taller and wider than the bar. */}
                <rect
                  x={PAD.left + index * slot}
                  y={PAD.top}
                  width={slot}
                  height={plotHeight}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHover(index)}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => {
                    if (range === "by-year") {
                      setRange(bucket.key);
                      setSelected(null);
                    } else {
                      setSelected(isSelected ? null : bucket.key);
                    }
                  }}
                >
                  <title>{`${bucketLabel(bucket.key, range)}: ${euro(bucket.total)}`}</title>
                </rect>
              </g>
            );
          })}
          <line x1={PAD.left} x2={width - PAD.right} y1={y(0)} y2={y(0)} stroke="#d1d5db" strokeWidth="1" />
        </svg>

        {hovered ? <Tooltip bucket={hovered} range={range} /> : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-500">
        <ul className="flex flex-wrap items-center gap-x-3 gap-y-1" aria-label="Legend">
          {WORK_AREAS.filter((area) => buckets.some((bucket) => bucket.areas[area.key].paid + bucket.areas[area.key].unpaid > 0)).map((area) => (
            <li key={area.key} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm" style={{ background: area.color }} aria-hidden="true" />
              {area.label}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <svg width="10" height="10" aria-hidden="true">
              <rect width="10" height="10" rx="2" fill="url(#hatch-outros)" stroke="#9ca3af" strokeWidth="0.5" />
            </svg>
            Hatched: not paid yet
          </li>
        </ul>
        <p className="tabular-nums">
          {euro(scopeTotal)} invoiced · {euro(scopePaid)} received · {euro(scopeTotal - scopePaid)} pending
        </p>
      </div>

      {selected ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-4">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <p className="text-sm font-semibold text-neutral-900">{bucketLabel(selected, range === "all" ? "all" : range)}</p>
            <button type="button" onClick={() => setSelected(null)} className="text-xs text-neutral-500 hover:text-neutral-900">
              Close
            </button>
          </div>
          {selectedEntries.length ? (
            <ul className="divide-y divide-neutral-100">
              {selectedEntries.map((entry) => {
                const state = payState(entry, today);
                return (
                  <li key={entry.id} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                    <span className="min-w-0">
                      <span className="block truncate text-neutral-900">{entry.description}</span>
                      <span className="text-[11px] text-neutral-500">
                        {entry.date.split("-").reverse().join("/")} · {entry.clientName ?? "No client"}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block tabular-nums">{euro(entry.amount)}</span>
                      <span className={cn("text-[11px]", state === "paid" ? "text-emerald-700" : state === "due" ? "text-amber-700" : "text-sky-700")}>
                        {state === "paid" ? "Paid" : state === "due" ? "To receive" : "Upcoming"}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-neutral-500">No entries in this period.</p>
          )}
        </div>
      ) : null}

      <details className="smooth-details group text-xs">
        <summary className="cursor-pointer list-none text-neutral-500 hover:text-neutral-900 [&::-webkit-details-marker]:hidden">Show as table</summary>
        <div className="mt-2 overflow-x-auto rounded-xl border border-neutral-200">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-neutral-50 text-neutral-500">
              <tr>
                <th className="px-3 py-2 font-medium">Period</th>
                {WORK_AREAS.map((area) => (
                  <th key={area.key} className="px-3 py-2 text-right font-medium">
                    {area.label}
                  </th>
                ))}
                <th className="px-3 py-2 text-right font-medium">Total</th>
                <th className="px-3 py-2 text-right font-medium">Not paid</th>
              </tr>
            </thead>
            <tbody>
              {buckets.map((bucket) => (
                <tr key={bucket.key} className="border-t border-neutral-100">
                  <td className="px-3 py-1.5">{bucketLabel(bucket.key, range)}</td>
                  {WORK_AREAS.map((area) => (
                    <td key={area.key} className="px-3 py-1.5 text-right">
                      {bucket.areas[area.key].paid + bucket.areas[area.key].unpaid ? euro(bucket.areas[area.key].paid + bucket.areas[area.key].unpaid) : "–"}
                    </td>
                  ))}
                  <td className="px-3 py-1.5 text-right font-medium">{euro(bucket.total)}</td>
                  <td className="px-3 py-1.5 text-right">{bucket.unpaid ? euro(bucket.unpaid) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

function Tooltip({ bucket, range }: { bucket: Bucket; range: RangeSelection }) {
  const rows = WORK_AREAS.map((area) => ({ area, ...bucket.areas[area.key] })).filter((row) => row.paid + row.unpaid > 0);

  return (
    <div className="pointer-events-none absolute right-3 top-3 z-10 w-56 rounded-xl border border-neutral-200 bg-white p-3 text-xs shadow-lg">
      <p className="font-semibold text-neutral-900">{bucketLabel(bucket.key, range)}</p>
      <p className="mb-2 tabular-nums text-neutral-500">{euro(bucket.total)} invoiced</p>
      {rows.length ? (
        <ul className="space-y-1">
          {rows.map((row) => (
            <li key={row.area.key} className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-neutral-700">
                <span className="size-2 rounded-sm" style={{ background: row.area.color }} aria-hidden="true" />
                {row.area.label}
              </span>
              <span className="tabular-nums text-neutral-900">
                {euro(row.paid + row.unpaid)}
                {row.unpaid ? <span className="text-neutral-400"> ({euro(row.unpaid)} unpaid)</span> : null}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-neutral-400">No entries.</p>
      )}
    </div>
  );
}
