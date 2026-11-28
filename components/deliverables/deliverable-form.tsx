"use client";

import { useRef } from "react";
import { Plus } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { createDeliverable } from "@/features/projects/actions/deliverables";

const fieldClass = "h-10 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm outline-none focus:border-neutral-400";

export function DeliverableForm({ projectId, typeSuggestions = [] }: { projectId: string; typeSuggestions?: string[] }) {
  const detailsRef = useRef<HTMLDetailsElement>(null);

  return (
    <details ref={detailsRef} className="smooth-details group rounded-2xl border border-dashed border-neutral-300 bg-white transition-colors open:border-solid open:border-neutral-200">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-3 transition-colors hover:bg-neutral-50 [&::-webkit-details-marker]:hidden">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full border bg-neutral-50 text-neutral-500 transition-colors group-open:bg-neutral-900 group-open:text-white">
          <Plus className="size-4 transition-transform group-open:rotate-45" aria-hidden="true" />
        </span>
        <span className="text-sm font-semibold">New deliverable</span>
      </summary>
      <ActionForm
        action={createDeliverable}
        resetOnSuccess
        onSuccess={() => detailsRef.current?.removeAttribute("open")}
        className="grid gap-4 border-t border-neutral-100 p-4 md:grid-cols-2"
      >
        <input type="hidden" name="projectId" value={projectId} />
        <label className="space-y-1.5">
          <span className="text-xs font-medium text-neutral-600">Title</span>
          <input name="title" required minLength={2} placeholder="e.g. Hero video, 6 Reels" className={fieldClass} />
        </label>
        <label className="space-y-1.5">
          <span className="text-xs font-medium text-neutral-600">Type</span>
          <input name="deliverableType" required minLength={2} list={`deliverable-types-${projectId}`} placeholder="Reels, Photos, Brand book" className={fieldClass} />
          <datalist id={`deliverable-types-${projectId}`}>
            {typeSuggestions.map((suggestion) => (
              <option key={suggestion} value={suggestion} />
            ))}
          </datalist>
        </label>
        <label className="space-y-1.5">
          <span className="text-xs font-medium text-neutral-600">Expected delivery</span>
          <input name="expectedDeliveryDate" type="date" className={fieldClass} />
        </label>
        <label className="space-y-1.5">
          <span className="text-xs font-medium text-neutral-600">Revisions included</span>
          <input name="revisionLimit" type="number" min="0" max="20" defaultValue="2" className={fieldClass} />
        </label>
        <label className="space-y-1.5 md:col-span-2">
          <span className="text-xs font-medium text-neutral-600">Review link (Google Drive, Frame.io…)</span>
          <input name="externalUrl" type="url" placeholder="https://drive.google.com/…" className={fieldClass} />
          <span className="block text-[11px] text-neutral-500">
            Optional. With a link, the deliverable goes straight to the client for review. Without one, it starts as below.
          </span>
        </label>
        <label className="space-y-1.5">
          <span className="text-xs font-medium text-neutral-600">Starting status (no link yet)</span>
          <select name="status" defaultValue="planned" className={fieldClass}>
            <option value="planned">Not started</option>
            <option value="in_progress">In production</option>
            <option value="editing">Editing</option>
          </select>
        </label>
        <label className="space-y-1.5 md:col-span-2">
          <span className="text-xs font-medium text-neutral-600">Internal note (team only)</span>
          <textarea name="internalNotes" rows={2} className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm outline-none focus:border-neutral-400" />
        </label>
        <div className="md:col-span-2">
          <SubmitButton pendingLabel="Creating…">Create deliverable</SubmitButton>
        </div>
      </ActionForm>
    </details>
  );
}
