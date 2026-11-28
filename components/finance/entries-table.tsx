"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Pencil } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { ConfirmSubmitButton } from "@/components/shared/confirm-submit-button";
import { bulkUpdateWorkEntries } from "@/features/finance/actions";
import { WORK_AREAS, getArea } from "@/features/finance/constants";
import { euro, localToday, payState, totals } from "@/features/finance/metrics";
import { cn } from "@/lib/utils/cn";
import type { WorkEntry } from "@/types/domain";
import { EntryForm, type Option } from "./entry-form";

type StateFilter = "all" | "paid" | "due" | "upcoming";
const control = "h-8 rounded-lg border border-neutral-200 bg-white px-2 text-xs";

const fmt = (iso: string) => iso.split("-").reverse().join("/");

/** The full income list: filters, sorting, selection with bulk actions, and inline editing. */
export function EntriesTable({
  entries,
  clients,
  projects,
  initialState = "all",
  hideClientColumn = false
}: {
  entries: WorkEntry[];
  clients: Option[];
  projects: Option[];
  initialState?: StateFilter;
  hideClientColumn?: boolean;
}) {
  const today = localToday();
  const years = useMemo(() => Array.from(new Set(entries.map((entry) => entry.date.slice(0, 4)))).sort().reverse(), [entries]);
  const [q, setQ] = useState("");
  const [year, setYear] = useState("all");
  const [area, setArea] = useState("all");
  const [state, setState] = useState<StateFilter>(initialState);
  const [client, setClient] = useState("all");
  const [sort, setSort] = useState<{ key: "date" | "amount"; dir: "asc" | "desc" }>({ key: "date", dir: "desc" });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<string | null>(null);
  const [bulkOp, setBulkOp] = useState<"client" | "project" | null>(null);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = entries.filter((entry) => {
      if (year !== "all" && !entry.date.startsWith(year)) return false;
      if (area !== "all" && entry.area !== area) return false;
      if (state !== "all" && payState(entry, today) !== state) return false;
      if (client === "none" && entry.clientId) return false;
      if (client !== "all" && client !== "none" && entry.clientId !== client) return false;
      if (!needle) return true;
      return `${entry.description} ${entry.clientName ?? ""} ${entry.projectName ?? ""} ${getArea(entry.area).label} ${fmt(entry.date)}`.toLowerCase().includes(needle);
    });

    return list.sort((a, b) => {
      const diff = sort.key === "amount" ? a.amount - b.amount : a.date.localeCompare(b.date);
      return (sort.dir === "asc" ? diff : -diff) || a.id.localeCompare(b.id);
    });
  }, [entries, q, year, area, state, client, sort, today]);

  const sum = totals(filtered, today);
  const filtersActive = q || year !== "all" || area !== "all" || state !== "all" || client !== "all";
  const allSelected = filtered.length > 0 && filtered.every((entry) => selected.has(entry.id));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelected(new Set());
        setBulkOp(null);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const sortHeader = (label: string, keyName: "date" | "amount", className?: string) => (
    <th className={cn("px-2 py-2 font-medium", className)}>
      <button
        type="button"
        onClick={() => setSort((current) => ({ key: keyName, dir: current.key === keyName && current.dir === "desc" ? "asc" : "desc" }))}
        className="inline-flex items-center gap-1 hover:text-neutral-900"
      >
        {label}
        {sort.key === keyName ? sort.dir === "desc" ? <ArrowDown className="size-3" aria-hidden="true" /> : <ArrowUp className="size-3" aria-hidden="true" /> : null}
      </button>
    </th>
  );

  const ids = [...selected];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input type="search" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search description, client, project…" aria-label="Search entries" className={cn(control, "min-w-48 flex-1 px-2.5")} />
        <select value={year} onChange={(event) => setYear(event.target.value)} aria-label="Year" className={control}>
          <option value="all">All years</option>
          {years.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <select value={area} onChange={(event) => setArea(event.target.value)} aria-label="Area" className={control}>
          <option value="all">All areas</option>
          {WORK_AREAS.map((item) => (
            <option key={item.key} value={item.key}>
              {item.label}
            </option>
          ))}
        </select>
        <select value={state} onChange={(event) => setState(event.target.value as StateFilter)} aria-label="Payment" className={control}>
          <option value="all">Any payment</option>
          <option value="paid">Paid</option>
          <option value="due">To receive</option>
          <option value="upcoming">Upcoming</option>
        </select>
        {!hideClientColumn ? (
          <select value={client} onChange={(event) => setClient(event.target.value)} aria-label="Client" className={cn(control, "max-w-44")}>
            <option value="all">All clients</option>
            <option value="none">No client</option>
            {clients.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        ) : null}
        {filtersActive ? (
          <button
            type="button"
            onClick={() => {
              setQ("");
              setYear("all");
              setArea("all");
              setState("all");
              setClient("all");
            }}
            className="text-xs text-neutral-500 hover:text-neutral-900"
          >
            Clear filters
          </button>
        ) : null}
      </div>

      <p className="text-xs tabular-nums text-neutral-500">
        {filtered.length} {filtered.length === 1 ? "entry" : "entries"} · {euro(sum.invoiced)} invoiced · {euro(sum.received)} received
        {sum.due ? ` · ${euro(sum.due)} to receive` : ""}
        {sum.upcoming ? ` · ${euro(sum.upcoming)} upcoming` : ""}
      </p>

      <div className="overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
        <table className="w-full min-w-[640px] text-left text-[13px]">
          <thead className="border-b border-neutral-100 text-[11px] uppercase tracking-wide text-neutral-400">
            <tr>
              <th className="w-8 px-3 py-2">
                <input
                  type="checkbox"
                  aria-label="Select all shown entries"
                  checked={allSelected}
                  onChange={() => setSelected(allSelected ? new Set() : new Set(filtered.map((entry) => entry.id)))}
                  className="size-3.5"
                />
              </th>
              {sortHeader("Date", "date")}
              <th className="px-2 py-2 font-medium">Description</th>
              {!hideClientColumn ? <th className="px-2 py-2 font-medium">Client</th> : null}
              <th className="px-2 py-2 font-medium">Project</th>
              {sortHeader("Amount", "amount", "text-right")}
              <th className="px-2 py-2 font-medium">Payment</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {filtered.map((entry) => {
              const ps = payState(entry, today);
              const area = getArea(entry.area);

              return (
                <Fragment key={entry.id}>
                  <tr className={cn("border-t border-neutral-100", selected.has(entry.id) && "bg-sky-50/60")}>
                    <td className="px-3 py-2">
                      <input type="checkbox" aria-label={`Select ${entry.description}`} checked={selected.has(entry.id)} onChange={() => toggle(entry.id)} className="size-3.5" />
                    </td>
                    <td className="whitespace-nowrap px-2 py-2 tabular-nums text-neutral-500">{fmt(entry.date)}</td>
                    <td className="px-2 py-2">
                      <span className="flex items-center gap-2">
                        <span className="size-2 shrink-0 rounded-full" style={{ background: area.color }} title={area.label} aria-hidden="true" />
                        <span className="text-neutral-900">{entry.description}</span>
                      </span>
                    </td>
                    {!hideClientColumn ? <td className="px-2 py-2 text-neutral-600">{entry.clientName ?? <span className="text-neutral-300">–</span>}</td> : null}
                    <td className="px-2 py-2 text-neutral-600">{entry.projectName ?? <span className="text-neutral-300">–</span>}</td>
                    <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-neutral-900">{euro(entry.amount, entry.amount % 1 ? 2 : 0)}</td>
                    <td className="px-2 py-2">
                      <ActionForm action={bulkUpdateWorkEntries} silentSuccess>
                        <input type="hidden" name="ids" value={entry.id} />
                        <input type="hidden" name="op" value={entry.paid ? "unpaid" : "paid"} />
                        <button
                          type="submit"
                          title={entry.paid ? "Mark as not paid" : "Mark as paid"}
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors",
                            ps === "paid" && "bg-emerald-50 text-emerald-800 hover:bg-emerald-100",
                            ps === "due" && "bg-amber-50 text-amber-900 hover:bg-amber-100",
                            ps === "upcoming" && "bg-sky-50 text-sky-800 hover:bg-sky-100"
                          )}
                        >
                          {ps === "paid" ? "Paid" : ps === "due" ? "To receive" : "Upcoming"}
                        </button>
                      </ActionForm>
                    </td>
                    <td className="px-2 py-2">
                      <button
                        type="button"
                        onClick={() => setEditing(editing === entry.id ? null : entry.id)}
                        aria-label={`Edit ${entry.description}`}
                        className="flex size-7 items-center justify-center rounded-md text-neutral-300 hover:bg-neutral-100 hover:text-neutral-700"
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                  {editing === entry.id ? (
                    <tr className="bg-neutral-50/70">
                      <td colSpan={hideClientColumn ? 7 : 8} className="px-3 py-3">
                        <EntryForm clients={clients} projects={projects} entry={entry} onDone={() => setEditing(null)} />
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
            {!filtered.length ? (
              <tr>
                <td colSpan={8} className="px-3 py-8 text-center text-sm text-neutral-500">
                  {entries.length ? "No entries match these filters." : "No income recorded yet."}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {selected.size ? (
        <div className="sticky bottom-3 z-20 flex flex-wrap items-center gap-2 rounded-2xl border border-neutral-200 bg-white p-2.5 shadow-lg">
          <span className="px-1 text-[13px] font-medium">{selected.size} selected</span>
          {(["paid", "unpaid"] as const).map((op) => (
            <ActionForm key={op} action={bulkUpdateWorkEntries} onSuccess={() => setSelected(new Set())}>
              {ids.map((id) => (
                <input key={id} type="hidden" name="ids" value={id} />
              ))}
              <input type="hidden" name="op" value={op} />
              <SubmitButton variant="outline" className="h-8 px-3 text-xs">
                Mark {op === "paid" ? "paid" : "not paid"}
              </SubmitButton>
            </ActionForm>
          ))}
          {bulkOp ? (
            <ActionForm action={bulkUpdateWorkEntries} onSuccess={() => { setSelected(new Set()); setBulkOp(null); }} className="flex items-center gap-1.5">
              {ids.map((id) => (
                <input key={id} type="hidden" name="ids" value={id} />
              ))}
              <input type="hidden" name="op" value={bulkOp} />
              <select name="value" aria-label={bulkOp === "client" ? "Client" : "Project"} className={cn(control, "max-w-48")} autoFocus>
                <option value="">{bulkOp === "client" ? "No client" : "No project"}</option>
                {(bulkOp === "client" ? clients : projects).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              <SubmitButton className="h-8 px-3 text-xs">Apply</SubmitButton>
            </ActionForm>
          ) : (
            <>
              <button type="button" onClick={() => setBulkOp("client")} className="h-8 rounded-lg border border-neutral-200 px-3 text-xs font-medium hover:bg-neutral-50">
                Set client…
              </button>
              <button type="button" onClick={() => setBulkOp("project")} className="h-8 rounded-lg border border-neutral-200 px-3 text-xs font-medium hover:bg-neutral-50">
                Set project…
              </button>
            </>
          )}
          <ActionForm action={bulkUpdateWorkEntries} onSuccess={() => setSelected(new Set())}>
            {ids.map((id) => (
              <input key={id} type="hidden" name="ids" value={id} />
            ))}
            <input type="hidden" name="op" value="delete" />
            <ConfirmSubmitButton
              triggerLabel="Delete"
              title={`Delete ${selected.size} ${selected.size === 1 ? "entry" : "entries"}?`}
              description="They'll be removed from your income and charts. This can't be undone."
              confirmLabel="Delete"
              triggerVariant="ghost"
              confirmVariant="danger"
              className="h-8 px-3 text-xs text-red-700 hover:bg-red-50"
            />
          </ActionForm>
          <button type="button" onClick={() => setSelected(new Set())} className="ml-auto text-xs text-neutral-500 hover:text-neutral-900">
            Clear (Esc)
          </button>
        </div>
      ) : null}
    </div>
  );
}
