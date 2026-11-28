"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { updateRevenueGoals } from "@/features/finance/actions";
import { WORK_AREAS } from "@/features/finance/constants";
import type { RevenueGoals } from "@/types/domain";

const field = "h-9 w-full rounded-lg border border-neutral-200 bg-white px-2.5 text-[13px] outline-none focus:border-neutral-400";

type Row = { key: string; value: string };

function OverrideList({ name, rows, setRows, type, placeholder }: { name: string; rows: Row[]; setRows: (rows: Row[]) => void; type: "month" | "year"; placeholder: string }) {
  return (
    <div className="space-y-1.5">
      {rows.map((row, index) => (
        <div key={index} className="flex items-center gap-1.5">
          <input
            type={type === "month" ? "month" : "number"}
            min={type === "year" ? 2020 : undefined}
            max={type === "year" ? 2100 : undefined}
            value={row.key}
            onChange={(event) => setRows(rows.map((item, i) => (i === index ? { ...item, key: event.target.value } : item)))}
            aria-label={type === "month" ? "Month" : "Year"}
            placeholder={placeholder}
            className={`${field} w-36`}
          />
          <input
            type="number"
            min="0"
            value={row.value}
            onChange={(event) => setRows(rows.map((item, i) => (i === index ? { ...item, value: event.target.value } : item)))}
            aria-label="Goal (€)"
            placeholder="€"
            className={`${field} w-28 tabular-nums`}
          />
          {row.key && row.value !== "" ? <input type="hidden" name={name} value={`${row.key}=${row.value}`} /> : null}
          <button type="button" onClick={() => setRows(rows.filter((_, i) => i !== index))} aria-label="Remove" className="flex size-8 items-center justify-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700">
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}
      <button type="button" onClick={() => setRows([...rows, { key: "", value: "" }])} className="flex items-center gap-1 text-xs font-medium text-neutral-500 hover:text-neutral-900">
        <Plus className="size-3.5" aria-hidden="true" />
        Add {type === "month" ? "a month" : "a year"}
      </button>
    </div>
  );
}

/** Monthly and annual revenue goals, with per-month/per-year exceptions (the panel's "Metas"). */
export function GoalsForm({ goals }: { goals: RevenueGoals }) {
  const [months, setMonths] = useState<Row[]>(Object.entries(goals.monthlyOverrides).map(([key, value]) => ({ key, value: String(value) })));
  const [years, setYears] = useState<Row[]>(Object.entries(goals.annualOverrides).map(([key, value]) => ({ key, value: String(value) })));

  return (
    <ActionForm action={updateRevenueGoals} className="grid gap-5 md:grid-cols-2">
      <div className="space-y-3">
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-neutral-500">Goals track</span>
          <select name="scope" defaultValue={goals.scope} className={field}>
            <option value="all">All income</option>
            {WORK_AREAS.map((area) => (
              <option key={area.key} value={area.key}>
                {area.label} only
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-neutral-500">Monthly goal (€)</span>
            <input name="monthlyDefault" type="number" min="0" defaultValue={goals.monthlyDefault || ""} className={`${field} tabular-nums`} />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-neutral-500">Annual goal (€)</span>
            <input name="annualDefault" type="number" min="0" defaultValue={goals.annualDefault || ""} className={`${field} tabular-nums`} />
          </label>
        </div>
        <SubmitButton className="h-9 px-3 text-[13px]">Save goals</SubmitButton>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <p className="text-[11px] font-medium text-neutral-500">Different goal for a month</p>
          <OverrideList name="monthlyOverride" rows={months} setRows={setMonths} type="month" placeholder="2026-12" />
        </div>
        <div className="space-y-1.5">
          <p className="text-[11px] font-medium text-neutral-500">Different goal for a year</p>
          <OverrideList name="annualOverride" rows={years} setRows={setYears} type="year" placeholder="2027" />
        </div>
      </div>
    </ActionForm>
  );
}
