import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { updateProjectPlan } from "@/features/projects/actions/details";
import { euro, localToday, payState, totals } from "@/features/finance/metrics";
import { cn } from "@/lib/utils/cn";
import type { Project, WorkEntry } from "@/types/domain";

const field = "h-9 w-full rounded-lg border border-neutral-200 bg-white px-2.5 text-[13px] outline-none focus:border-neutral-400";
const STATE_COLOR = { paid: "#1baf7a", due: "#eda100", upcoming: "#2a78d6" } as const;

const dayNumber = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86_400_000;
const short = (iso: string) => iso.split("-").reverse().slice(0, 2).join("/");

/**
 * Where budget, dates and income meet: how much of the budget is invoiced and paid, and when,
 * on a strip from the project's start date to its end date.
 */
export function ProjectBudget({ project, entries, editable }: { project: Project; entries: WorkEntry[]; editable: boolean }) {
  const today = localToday();
  const sum = totals(entries, today);
  const budget = project.budget ?? 0;
  const scale = Math.max(budget, sum.invoiced, 1);
  const leftToInvoice = Math.max(0, budget - sum.invoiced);
  const overBudget = budget > 0 && sum.invoiced > budget;
  const dates = entries.map((entry) => entry.date).sort();
  const start = project.startsOn ?? dates[0] ?? null;
  const end = project.endsOn ?? dates[dates.length - 1] ?? null;
  const span = start && end ? Math.max(1, dayNumber(end) - dayNumber(start)) : 1;
  const position = (iso: string) => (start ? Math.min(100, Math.max(0, ((dayNumber(iso) - dayNumber(start)) / span) * 100)) : 0);
  const outside = start && end ? entries.filter((entry) => entry.date < start || entry.date > end).length : 0;
  const elapsed = start && end ? position(today) : null;

  const segments = [
    { key: "received", label: "Received", value: sum.received, color: STATE_COLOR.paid },
    { key: "due", label: "To receive", value: sum.due, color: STATE_COLOR.due },
    { key: "upcoming", label: "Upcoming", value: sum.upcoming, color: STATE_COLOR.upcoming }
  ];

  return (
    <div className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-4">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          ["Budget", budget ? euro(budget) : "Not set"],
          ["Invoiced", euro(sum.invoiced)],
          ["Received", euro(sum.received)],
          ["To receive", euro(sum.due + sum.upcoming)],
          [overBudget ? "Over budget" : "Left to invoice", overBudget ? euro(sum.invoiced - budget) : budget ? euro(leftToInvoice) : "–"]
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-[11px] text-neutral-500">{label}</dt>
            <dd className={cn("mt-0.5 text-[15px] font-semibold tabular-nums text-neutral-900", label === "Over budget" && "text-amber-700")}>{value}</dd>
          </div>
        ))}
      </dl>

      <div className="space-y-1.5">
        <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full bg-neutral-100" role="img" aria-label={`${euro(sum.invoiced)} invoiced of ${budget ? euro(budget) : "no"} budget`}>
          {segments.filter((segment) => segment.value > 0).map((segment) => (
            <span key={segment.key} style={{ width: `${(segment.value / scale) * 100}%`, background: segment.color }} title={`${segment.label}: ${euro(segment.value)}`} />
          ))}
        </div>
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-neutral-500">
          {segments.map((segment) => (
            <li key={segment.key} className="flex items-center gap-1.5">
              <span className="size-2 rounded-sm" style={{ background: segment.color }} aria-hidden="true" />
              {segment.label}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <span className="size-2 rounded-sm bg-neutral-200" aria-hidden="true" />
            {budget ? "Not invoiced yet" : "No budget set"}
          </li>
        </ul>
      </div>

      {start && end ? (
        <div className="space-y-1">
          <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">Income over the project</p>
          <div className="relative h-10">
            <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-neutral-200" />
            {elapsed !== null && today >= start ? (
              <div className="absolute left-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-neutral-400" style={{ width: `${elapsed}%` }} />
            ) : null}
            {entries.map((entry) => {
              const state = payState(entry, today);
              return (
                <span
                  key={entry.id}
                  className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white"
                  style={{ left: `${position(entry.date)}%`, background: STATE_COLOR[state] }}
                  title={`${short(entry.date)} · ${entry.description} · ${euro(entry.amount)} (${state === "paid" ? "paid" : state === "due" ? "to receive" : "upcoming"})`}
                />
              );
            })}
            {today >= start && today <= end ? (
              <span className="absolute top-0 h-full w-px bg-neutral-900" style={{ left: `${position(today)}%` }} title="Today" />
            ) : null}
          </div>
          <div className="flex justify-between text-[11px] tabular-nums text-neutral-500">
            <span>{project.startsOn ? "Starts" : "First entry"} {short(start)}</span>
            {outside ? <span className="text-amber-700">{outside} outside the project dates</span> : null}
            <span>{project.endsOn ? "Ends" : "Last entry"} {short(end)}</span>
          </div>
        </div>
      ) : (
        <p className="text-xs text-neutral-500">Set start and end dates to see when income lands across the project.</p>
      )}

      {editable ? (
        <details className="smooth-details group border-t border-neutral-100 pt-3">
          <summary className="cursor-pointer list-none text-xs font-medium text-neutral-500 hover:text-neutral-900 [&::-webkit-details-marker]:hidden">Edit budget and dates</summary>
          <ActionForm action={updateProjectPlan} className="mt-3 grid gap-2 sm:grid-cols-[8rem_10rem_10rem_auto] sm:items-end">
            <input type="hidden" name="projectId" value={project.id} />
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-neutral-500">Budget (€)</span>
              <input name="budget" inputMode="decimal" defaultValue={project.budget ?? ""} className={cn(field, "tabular-nums")} />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-neutral-500">Starts on</span>
              <input name="startsOn" type="date" defaultValue={project.startsOn ?? ""} className={field} />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-neutral-500">Ends on</span>
              <input name="endsOn" type="date" defaultValue={project.endsOn ?? ""} className={field} />
            </label>
            <SubmitButton className="h-9 px-3 text-[13px]">Save</SubmitButton>
          </ActionForm>
        </details>
      ) : null}
    </div>
  );
}
