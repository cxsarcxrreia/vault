"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { Button } from "@/components/ui/button";
import { createWorkEntry, updateWorkEntry } from "@/features/finance/actions";
import { WORK_AREAS } from "@/features/finance/constants";
import { localToday } from "@/features/finance/metrics";
import { cn } from "@/lib/utils/cn";
import type { WorkArea, WorkEntry } from "@/types/domain";

export type Option = { id: string; name: string; clientId?: string | null };

const field = "h-9 w-full min-w-0 rounded-lg border border-neutral-200 bg-white px-2.5 text-[13px] outline-none focus:border-neutral-400";
const NEW_CLIENT = "__new__";

/**
 * Add or edit an income entry. Linking a project fills in its client automatically on save.
 * `fixed` pins the client or project (e.g. when adding from a project page).
 */
export function EntryForm({
  clients,
  projects,
  entry,
  fixed,
  defaultArea = "fotovideo",
  onDone,
  compact = false
}: {
  clients: Option[];
  projects: Option[];
  entry?: WorkEntry;
  fixed?: { clientId?: string | null; projectId?: string | null };
  defaultArea?: WorkArea;
  onDone?: () => void;
  compact?: boolean;
}) {
  const [paid, setPaid] = useState(entry ? entry.paid : true);
  const [clientId, setClientId] = useState(entry?.clientId ?? fixed?.clientId ?? "");
  const [projectId, setProjectId] = useState(entry?.projectId ?? fixed?.projectId ?? "");
  const visibleProjects = clientId && clientId !== NEW_CLIENT ? projects.filter((project) => !project.clientId || project.clientId === clientId) : projects;

  return (
    <ActionForm
      action={entry ? updateWorkEntry : createWorkEntry}
      resetOnSuccess={!entry}
      onSuccess={() => {
        if (!entry) {
          setPaid(true);
        }

        onDone?.();
      }}
      className={cn("grid gap-2.5", compact ? "sm:grid-cols-[8.5rem_minmax(0,1fr)_7rem]" : "sm:grid-cols-[9rem_minmax(0,1fr)_8rem_10rem]")}
    >
      {entry ? <input type="hidden" name="entryId" value={entry.id} /> : null}
      <input type="hidden" name="paid" value={paid ? "1" : "0"} />
      <label className="space-y-1">
        <span className="text-[11px] font-medium text-neutral-500">Date</span>
        <input name="date" type="date" required defaultValue={entry?.date ?? localToday()} className={field} />
      </label>
      <label className="space-y-1">
        <span className="text-[11px] font-medium text-neutral-500">Description</span>
        <input name="description" required maxLength={300} defaultValue={entry?.description} placeholder="e.g. Aftermovie edit" className={field} />
      </label>
      <label className="space-y-1">
        <span className="text-[11px] font-medium text-neutral-500">Amount (€)</span>
        <input name="amount" type="number" min="0.01" step="0.01" required defaultValue={entry?.amount} className={cn(field, "tabular-nums")} />
      </label>
      <label className="space-y-1">
        <span className="text-[11px] font-medium text-neutral-500">Area</span>
        <select name="area" defaultValue={entry?.area ?? defaultArea} className={field}>
          {WORK_AREAS.map((area) => (
            <option key={area.key} value={area.key}>
              {area.label}
            </option>
          ))}
        </select>
      </label>

      {fixed?.clientId === undefined || entry ? (
        <label className="space-y-1">
          <span className="text-[11px] font-medium text-neutral-500">Client</span>
          <select name="clientId" value={clientId} onChange={(event) => setClientId(event.target.value)} className={field}>
            <option value="">No client</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name}
              </option>
            ))}
            {!entry ? <option value={NEW_CLIENT}>+ New client…</option> : null}
          </select>
        </label>
      ) : (
        <input type="hidden" name="clientId" value={fixed.clientId ?? ""} />
      )}
      {clientId === NEW_CLIENT ? (
        <label className="space-y-1">
          <span className="text-[11px] font-medium text-neutral-500">New client name</span>
          <input name="newClientName" required minLength={2} maxLength={120} className={field} />
        </label>
      ) : null}

      {fixed?.projectId === undefined || entry ? (
        <label className="space-y-1">
          <span className="text-[11px] font-medium text-neutral-500">Project</span>
          <select name="projectId" value={projectId} onChange={(event) => setProjectId(event.target.value)} className={field}>
            <option value="">No project</option>
            {visibleProjects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <input type="hidden" name="projectId" value={fixed.projectId ?? ""} />
      )}

      <div className="space-y-1">
        <span className="text-[11px] font-medium text-neutral-500">Payment</span>
        <div role="radiogroup" aria-label="Payment" className="flex h-9 rounded-lg border border-neutral-200 p-0.5">
          {[
            [true, "Received"],
            [false, "Not yet"]
          ].map(([value, label]) => (
            <button
              key={String(value)}
              type="button"
              role="radio"
              aria-checked={paid === value}
              onClick={() => setPaid(value as boolean)}
              className={cn("flex-1 rounded-md text-xs font-medium transition-colors", paid === value ? (value ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900") : "text-neutral-500 hover:text-neutral-900")}
            >
              {label as string}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-end gap-2">
        <SubmitButton className="h-9 px-3 text-[13px]">{entry ? "Save" : "Add entry"}</SubmitButton>
        {onDone && entry ? (
          <Button type="button" variant="ghost" className="h-9 px-3 text-[13px]" onClick={onDone}>
            Cancel
          </Button>
        ) : null}
      </div>
    </ActionForm>
  );
}
