import Link from "next/link";
import type { ReactNode } from "react";
import { euro, type Totals } from "@/features/finance/metrics";
import { cn } from "@/lib/utils/cn";
import type { WorkEntry } from "@/types/domain";

export function Kpi({ label, value, sub, tone }: { label: string; value: string; sub?: ReactNode; tone?: "good" | "warn" }) {
  return (
    <div className="min-w-0 rounded-2xl border border-neutral-200 bg-white p-4">
      <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">{label}</p>
      <p className={cn("mt-1 text-[22px] font-semibold tabular-nums leading-tight text-neutral-900", tone === "good" && "text-emerald-700", tone === "warn" && "text-amber-700")}>{value}</p>
      {sub ? <p className="mt-1 text-xs text-neutral-500">{sub}</p> : null}
    </div>
  );
}

/** Progress ring toward a goal. The arc caps at 100%; the printed percentage doesn't. */
export function GoalRing({ label, value, goal, color, caption }: { label: string; value: number; goal: number; color: string; caption?: string }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const ratio = goal > 0 ? value / goal : 0;
  const reached = goal > 0 && value >= goal;

  return (
    <div className="flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-4">
      <svg width="104" height="104" viewBox="0 0 104 104" role="img" aria-label={`${label}: ${Math.round(ratio * 100)}% of ${euro(goal)}`}>
        <circle cx="52" cy="52" r={radius} fill="none" stroke="#eef0f3" strokeWidth="9" />
        <circle
          cx="52"
          cy="52"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={`${Math.min(1, ratio) * circumference} ${circumference}`}
          transform="rotate(-90 52 52)"
        />
        <text x="52" y="57" textAnchor="middle" fontSize="17" fontWeight="600" fill="#111827" className="tabular-nums">
          {goal > 0 ? `${Math.round(ratio * 100)}%` : "–"}
        </text>
      </svg>
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">{label}</p>
        <p className="mt-0.5 text-[15px] font-semibold tabular-nums text-neutral-900">
          {euro(value)} <span className="font-normal text-neutral-400">/ {goal > 0 ? euro(goal) : "no goal"}</span>
        </p>
        <p className={cn("mt-0.5 text-xs", reached ? "text-emerald-700" : "text-neutral-500")}>
          {goal <= 0 ? "Set a goal below." : reached ? "Goal reached" : `${euro(goal - value)} to go`}
          {caption ? ` · ${caption}` : ""}
        </p>
      </div>
    </div>
  );
}

/** Part-to-whole as one segmented bar plus a labelled table (the table carries the identity, not color alone). */
export function Breakdown({ rows, emptyText }: { rows: Array<{ key: string; label: string; value: number; share: number; color: string; href?: string; sub?: string }>; emptyText: string }) {
  if (!rows.length) {
    return <p className="text-sm text-neutral-500">{emptyText}</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full" role="img" aria-label="Share of total">
        {rows.map((row) => (
          <span key={row.key} style={{ width: `${Math.max(row.share * 100, 0.8)}%`, background: row.color }} title={`${row.label}: ${euro(row.value)}`} />
        ))}
      </div>
      <ul className="divide-y divide-neutral-100">
        {rows.map((row) => (
          <li key={row.key} className="flex items-center justify-between gap-3 py-2 text-[13px]">
            <span className="flex min-w-0 items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-sm" style={{ background: row.color }} aria-hidden="true" />
              {row.href ? (
                <Link href={row.href} className="truncate text-neutral-900 hover:underline">
                  {row.label}
                </Link>
              ) : (
                <span className="truncate text-neutral-900">{row.label}</span>
              )}
              {row.sub ? <span className="shrink-0 text-[11px] text-neutral-400">{row.sub}</span> : null}
            </span>
            <span className="shrink-0 tabular-nums text-neutral-700">
              {euro(row.value)} <span className="text-neutral-400">{Math.round(row.share * 100)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** "Projected vs received": what's in, what's owed, what's scheduled, and what budgets still allow. */
export function RevenueOutlook({
  totals,
  potential,
  due,
  upcoming
}: {
  totals: Totals;
  potential: { active: number; proposed: number; total: number };
  due: WorkEntry[];
  upcoming: WorkEntry[];
}) {
  const projected = totals.invoiced + potential.total;
  const parts = [
    { key: "received", label: "Received", value: totals.received, color: "#1baf7a" },
    { key: "due", label: "To receive", value: totals.due, color: "#eda100" },
    { key: "upcoming", label: "Upcoming", value: totals.upcoming, color: "#2a78d6" },
    { key: "potential", label: "Budget left", value: potential.total, color: "#c7ccd4" }
  ];

  return (
    <div className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">Projected</p>
        <p className="text-[22px] font-semibold tabular-nums text-neutral-900">{euro(projected)}</p>
      </div>
      <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full bg-neutral-100" role="img" aria-label="Projected revenue split">
        {projected > 0
          ? parts.filter((part) => part.value > 0).map((part) => <span key={part.key} style={{ width: `${(part.value / projected) * 100}%`, background: part.color }} title={`${part.label}: ${euro(part.value)}`} />)
          : null}
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {parts.map((part) => (
          <div key={part.key}>
            <dt className="flex items-center gap-1.5 text-[11px] text-neutral-500">
              <span className="size-2 rounded-sm" style={{ background: part.color }} aria-hidden="true" />
              {part.label}
            </dt>
            <dd className="mt-0.5 text-[15px] font-semibold tabular-nums text-neutral-900">{euro(part.value)}</dd>
            <dd className="text-[11px] text-neutral-400">
              {part.key === "received" && totals.invoiced ? `${Math.round((totals.received / totals.invoiced) * 100)}% of invoiced` : null}
              {part.key === "due" ? `${totals.dueCount} ${totals.dueCount === 1 ? "entry" : "entries"}` : null}
              {part.key === "upcoming" ? `${totals.upcomingCount} scheduled` : null}
              {part.key === "potential" ? `${euro(potential.active)} active · ${euro(potential.proposed)} proposed` : null}
            </dd>
          </div>
        ))}
      </dl>
      {due.length || upcoming.length ? (
        <div className="grid gap-4 border-t border-neutral-100 pt-3 sm:grid-cols-2">
          <EntryMiniList title="Oldest to receive" entries={due} href="/admin/entries?state=due" />
          <EntryMiniList title="Next upcoming" entries={upcoming} href="/admin/entries?state=upcoming" />
        </div>
      ) : (
        <p className="border-t border-neutral-100 pt-3 text-xs text-emerald-700">Everything already done has been paid.</p>
      )}
    </div>
  );
}

function EntryMiniList({ title, entries, href }: { title: string; entries: WorkEntry[]; href: string }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <div className="flex items-baseline justify-between">
        <p className="text-xs font-medium text-neutral-700">{title}</p>
        <Link href={href} className="text-[11px] text-neutral-500 hover:text-neutral-900">
          See all
        </Link>
      </div>
      {entries.length ? (
        <ul className="space-y-1">
          {entries.map((entry) => (
            <li key={entry.id} className="flex items-center justify-between gap-2 text-xs">
              <span className="min-w-0 truncate text-neutral-700">
                <span className="tabular-nums text-neutral-400">{entry.date.split("-").reverse().join("/")}</span> {entry.description}
              </span>
              <span className="shrink-0 tabular-nums text-neutral-900">{euro(entry.amount)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-neutral-400">Nothing here.</p>
      )}
    </div>
  );
}
