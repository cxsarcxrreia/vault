"use client";

import { useId, useMemo, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { ConfirmSubmitButton } from "@/components/shared/confirm-submit-button";
import { Button } from "@/components/ui/button";
import {
  createResponsibilityItem,
  deleteResponsibilityItem,
  updateResponsibilityItem
} from "@/features/projects/actions/responsibilities";
import { RESPONSIBILITY_OWNER_ORDER, RESPONSIBILITY_OWNERS, getResponsibilityOwnerLabel } from "@/features/projects/responsibilities";
import { cn } from "@/lib/utils/cn";
import type { ResponsibilityItem, ResponsibilityOwner, ResponsibilityPreset } from "@/types/domain";

const ownerStyles: Record<ResponsibilityOwner, { dot: string; chip: string; label: string }> = {
  agency: { dot: "bg-sky-500", chip: "border-sky-200 bg-sky-50 text-sky-800", label: "Agency" },
  client: { dot: "bg-amber-500", chip: "border-amber-200 bg-amber-50 text-amber-900", label: "Client" },
  shared: { dot: "bg-emerald-500", chip: "border-emerald-200 bg-emerald-50 text-emerald-800", label: "Shared" },
  external: { dot: "bg-violet-500", chip: "border-violet-200 bg-violet-50 text-violet-800", label: "External" }
};

const groupHints: Record<ResponsibilityOwner, string> = {
  agency: "Handled by the agency",
  client: "Waiting on the client",
  shared: "Done together",
  external: "Contractors and partners"
};

type ResponsibilityListProps = {
  items: ResponsibilityItem[];
  mode?: "readonly" | "admin";
  projectId?: string;
  presets?: ResponsibilityPreset[];
};

export function OwnerChip({ owner, className }: { owner: ResponsibilityOwner; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium", ownerStyles[owner].chip, className)}>
      <span className={cn("size-1.5 rounded-full", ownerStyles[owner].dot)} aria-hidden="true" />
      {getResponsibilityOwnerLabel(owner)}
    </span>
  );
}

function OwnerPicker({ value, onChange }: { value: ResponsibilityOwner; onChange: (owner: ResponsibilityOwner) => void }) {
  return (
    <div role="radiogroup" aria-label="Owner" className="flex flex-wrap gap-1.5">
      {RESPONSIBILITY_OWNERS.map((option) => {
        const selected = option.value === value;

        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            title={option.description}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
              selected ? ownerStyles[option.value].chip : "border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50"
            )}
          >
            <span className={cn("size-1.5 rounded-full", selected ? ownerStyles[option.value].dot : "bg-neutral-300")} aria-hidden="true" />
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function ResponsibilityEditor({
  projectId,
  item,
  defaultOwner,
  presets,
  onDone
}: {
  projectId: string;
  item?: ResponsibilityItem;
  defaultOwner: ResponsibilityOwner;
  presets: ResponsibilityPreset[];
  onDone: () => void;
}) {
  const listId = useId();
  const [owner, setOwner] = useState<ResponsibilityOwner>(item?.owner ?? defaultOwner);

  return (
    <div
      className="rounded-xl border border-neutral-300 bg-white p-3 shadow-sm"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onDone();
        }
      }}
    >
      <ActionForm action={item ? updateResponsibilityItem : createResponsibilityItem} onSuccess={onDone} className="space-y-3">
        <input type="hidden" name="projectId" value={projectId} />
        {item ? <input type="hidden" name="responsibilityId" value={item.id} /> : null}
        <input type="hidden" name="owner" value={owner} />
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-neutral-500">Responsibility</span>
          <input
            name="title"
            required
            minLength={2}
            maxLength={120}
            autoFocus
            list={listId}
            defaultValue={item?.title}
            placeholder="e.g. Voice over, Drone footage, Publishing"
            onChange={(event) => {
              if (item) {
                return;
              }

              const match = presets.find((preset) => preset.title.toLowerCase() === event.target.value.trim().toLowerCase());

              if (match) {
                setOwner(match.owner);
              }
            }}
            className="h-9 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm outline-none focus:border-neutral-400"
          />
          <datalist id={listId}>
            {presets.map((preset) => (
              <option key={preset.title} value={preset.title} />
            ))}
          </datalist>
        </label>
        <div className="space-y-1">
          <span className="text-[11px] font-medium text-neutral-500">Who owns it</span>
          <OwnerPicker value={owner} onChange={setOwner} />
        </div>
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-neutral-500">
            {owner === "external" ? "Who exactly (optional)" : "Specific person (optional)"}
          </span>
          <input
            name="assigneeName"
            maxLength={120}
            defaultValue={item?.assigneeName}
            placeholder={owner === "external" ? "e.g. João (drone pilot)" : owner === "client" ? "e.g. Marta from marketing" : "e.g. Ana"}
            className="h-9 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm outline-none focus:border-neutral-400"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-neutral-500">Note for the client (optional)</span>
          <input
            name="notes"
            maxLength={600}
            defaultValue={item?.notes}
            placeholder="What this involves or what's needed"
            className="h-9 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm outline-none focus:border-neutral-400"
          />
        </label>
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" className="h-8 px-3 text-[13px]" onClick={onDone}>
            Cancel
          </Button>
          <SubmitButton className="h-8 px-3 text-[13px]">{item ? "Save" : "Add"}</SubmitButton>
        </div>
      </ActionForm>
      {item ? (
        <ActionForm action={deleteResponsibilityItem} onSuccess={onDone} className="mt-2 border-t border-neutral-100 pt-2">
          <input type="hidden" name="projectId" value={projectId} />
          <input type="hidden" name="responsibilityId" value={item.id} />
          <ConfirmSubmitButton
            triggerLabel="Remove responsibility"
            title={`Remove "${item.title}"?`}
            description="It will disappear from the project and the client portal. You can add it again later."
            confirmLabel="Remove"
            triggerVariant="ghost"
            confirmVariant="danger"
            className="h-7 px-2 text-xs text-red-700 hover:bg-red-50"
          />
        </ActionForm>
      ) : null}
    </div>
  );
}

function ResponsibilityRow({ item, editable, onEdit }: { item: ResponsibilityItem; editable: boolean; onEdit: () => void }) {
  const content = (
    <>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-1.5 text-[13px] font-medium text-neutral-900">
          {item.title}
          {item.assigneeName ? <span className="text-xs font-normal text-neutral-500">· {item.assigneeName}</span> : null}
        </span>
        {item.notes ? <span className="mt-0.5 block text-xs leading-5 text-neutral-500">{item.notes}</span> : null}
      </span>
      {editable ? (
        <Pencil className="mt-0.5 size-3.5 shrink-0 text-neutral-300 transition-colors group-hover:text-neutral-600" aria-hidden="true" />
      ) : null}
    </>
  );

  if (!editable) {
    return <li className="flex gap-3 rounded-lg px-3 py-2">{content}</li>;
  }

  return (
    <li>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${item.title}`}
        className="group flex w-full gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-neutral-50"
      >
        {content}
      </button>
    </li>
  );
}

export function ResponsibilityList({ items, mode = "readonly", projectId, presets = [] }: ResponsibilityListProps) {
  const canEdit = mode === "admin" && Boolean(projectId);
  // "new:<owner>" while adding to a group, or the id of the row being edited.
  const [editing, setEditing] = useState<string | null>(null);

  const groups = useMemo(
    () =>
      RESPONSIBILITY_OWNER_ORDER.map((owner) => ({
        owner,
        items: items.filter((item) => item.owner === owner)
      })),
    [items]
  );

  const unusedPresets = useMemo(() => {
    const used = new Set(items.map((item) => item.title.toLowerCase()));
    return presets.filter((preset) => !used.has(preset.title.toLowerCase()));
  }, [items, presets]);

  const visibleGroups = canEdit ? groups : groups.filter((group) => group.items.length);

  if (!canEdit && !items.length) {
    return (
      <div className="rounded-2xl border border-dashed border-neutral-200 bg-white px-4 py-6 text-center text-sm text-neutral-500">
        The team hasn&apos;t shared who owns what yet.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {canEdit && !items.length ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
          Add who owns what so the client knows what&apos;s on them. Start from the suggestions below or add your own.
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {visibleGroups.map((group) => {
          const isAdding = editing === `new:${group.owner}`;

          return (
            <section key={group.owner} className="flex flex-col rounded-2xl border border-neutral-200 bg-white p-2" aria-label={`${ownerStyles[group.owner].label} responsibilities`}>
              <header className="flex items-center justify-between gap-2 px-3 pb-1 pt-2">
                <div className="flex items-center gap-2">
                  <OwnerChip owner={group.owner} />
                  <span className="text-[11px] text-neutral-400">{groupHints[group.owner]}</span>
                </div>
                <span className="text-[11px] tabular-nums text-neutral-400">{group.items.length}</span>
              </header>

              {group.items.length ? (
                <ul className="flex-1">
                  {group.items.map((item) =>
                    canEdit && editing === item.id ? (
                      <li key={item.id} className="py-1">
                        <ResponsibilityEditor
                          projectId={projectId!}
                          item={item}
                          defaultOwner={item.owner}
                          presets={presets}
                          onDone={() => setEditing(null)}
                        />
                      </li>
                    ) : (
                      <ResponsibilityRow key={item.id} item={item} editable={canEdit} onEdit={() => setEditing(item.id)} />
                    )
                  )}
                </ul>
              ) : !isAdding ? (
                <p className="flex-1 px-3 py-2 text-xs text-neutral-400">Nothing assigned yet.</p>
              ) : null}

              {canEdit ? (
                isAdding ? (
                  <div className="pt-1">
                    <ResponsibilityEditor
                      projectId={projectId!}
                      defaultOwner={group.owner}
                      presets={presets}
                      onDone={() => setEditing(null)}
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditing(`new:${group.owner}`)}
                    className="mt-1 flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-neutral-500 transition-colors hover:bg-neutral-50 hover:text-neutral-900"
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                    Add
                  </button>
                )
              ) : null}
            </section>
          );
        })}
      </div>

      {canEdit && unusedPresets.length ? (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="mr-1 text-[11px] font-medium text-neutral-400">Suggestions</span>
          {unusedPresets.slice(0, 10).map((preset) => (
            <ActionForm key={preset.title} action={createResponsibilityItem}>
              <input type="hidden" name="projectId" value={projectId} />
              <input type="hidden" name="title" value={preset.title} />
              <input type="hidden" name="owner" value={preset.owner} />
              <button
                type="submit"
                title={`Add "${preset.title}" as ${getResponsibilityOwnerLabel(preset.owner)}`}
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-neutral-300 px-2.5 py-1 text-xs text-neutral-600 transition-colors hover:border-solid hover:bg-neutral-50 hover:text-neutral-900 aria-busy:opacity-50"
              >
                <Plus className="size-3" aria-hidden="true" />
                {preset.title}
              </button>
            </ActionForm>
          ))}
        </div>
      ) : null}
    </div>
  );
}
