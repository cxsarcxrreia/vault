"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { FileText, GripVertical, Plus, Sparkles, X } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { Button, ButtonLink } from "@/components/ui/button";
import { createServiceTemplate, updateServiceTemplate } from "@/features/projects/actions/templates";
import { MACRO_PHASES } from "@/features/projects/constants";
import { RESPONSIBILITY_OWNERS } from "@/features/projects/responsibilities";
import { phaseKeyFromName } from "@/features/projects/template-phases";
import { cn } from "@/lib/utils/cn";
import type { ResponsibilityOwner, ResponsibilityPreset, TemplatePhaseDefinition } from "@/types/domain";

export type TemplateBuilderInitial = {
  templateId?: string;
  name: string;
  phases: TemplatePhaseDefinition[];
  deliverableTypes: string[];
  responsibilityPresets: ResponsibilityPreset[];
};

type ServiceTemplateBuilderFormProps = {
  source?: "templates" | "project-draft";
  /** Prefill for "Duplicate" and "Edit". With a templateId the form saves changes to that template. */
  initial?: TemplateBuilderInitial;
};

const STANDARD_PHASES: TemplatePhaseDefinition[] = MACRO_PHASES.map((phase) => ({ ...phase }));
const ownerDot: Record<ResponsibilityOwner, string> = {
  agency: "bg-sky-500",
  client: "bg-amber-500",
  shared: "bg-emerald-500",
  external: "bg-violet-500"
};

function uniquePhaseKey(name: string, existing: string[]) {
  const base = phaseKeyFromName(name, existing.length);

  if (!existing.includes(base)) {
    return base;
  }

  let suffix = 2;

  while (existing.includes(`${base}_${suffix}`)) {
    suffix += 1;
  }

  return `${base}_${suffix}`;
}

/** Closes a floating panel on outside click or Escape. */
function useDismiss(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    const onPointerDown = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        onClose();
      }
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  return ref;
}

/**
 * The "+" between timeline nodes. Drop a dragged phase on it, or click it to insert an
 * existing phase or create a new one right at that position.
 */
function InsertSlot({
  index,
  open,
  dropActive,
  available,
  onOpen,
  onClose,
  onInsertExisting,
  onCreate,
  onDragOver,
  onDrop,
  wide
}: {
  index: number;
  open: boolean;
  dropActive: boolean;
  available: TemplatePhaseDefinition[];
  onOpen: () => void;
  onClose: () => void;
  onInsertExisting: (phaseKey: string) => void;
  onCreate: (name: string) => void;
  onDragOver: (event: DragEvent<HTMLDivElement>) => void;
  onDrop: () => void;
  wide?: boolean;
}) {
  const [name, setName] = useState("");
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const ref = useDismiss(open, onClose);

  // The timeline scrolls horizontally, so the popover is positioned against the viewport
  // instead of the slot (an absolutely positioned panel would be clipped).
  useEffect(() => {
    if (!open) {
      return;
    }

    const close = (event: Event) => {
      // Scrolling the popover's own list shouldn't close it.
      if (event.target instanceof Node && ref.current?.contains(event.target)) {
        return;
      }

      onClose();
    };
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open, onClose, ref]);

  const create = () => {
    if (name.trim()) {
      onCreate(name.trim());
      setName("");
    }
  };

  return (
    <div ref={ref} className={cn("relative flex shrink-0 items-center justify-center", wide ? "md:min-w-12 md:flex-1" : "md:w-12")}>
      <div
        onDragOver={onDragOver}
        onDrop={onDrop}
        className={cn("flex w-full items-center justify-center rounded-lg py-1 transition-colors md:h-full", dropActive && "bg-sky-50 ring-1 ring-sky-300")}
      >
        <button
          type="button"
          onClick={(event) => {
            if (open) {
              onClose();
              return;
            }

            const rect = event.currentTarget.getBoundingClientRect();
            const width = 256;
            setPosition({
              left: Math.min(Math.max(8, rect.left + rect.width / 2 - width / 2), window.innerWidth - width - 8),
              top: rect.bottom + 8
            });
            onOpen();
          }}
          aria-label={`Add a phase at position ${index + 1}`}
          aria-expanded={open}
          className={cn(
            "flex size-7 items-center justify-center rounded-full border bg-white text-neutral-400 shadow-sm transition-all hover:scale-110 hover:border-neutral-400 hover:text-neutral-900",
            (open || dropActive) && "scale-110 border-neutral-900 text-neutral-900"
          )}
        >
          <Plus className="size-3.5" aria-hidden="true" />
        </button>
      </div>

      {open && position ? (
        <div
          style={{ left: position.left, top: position.top }}
          className="fixed z-50 w-64 rounded-xl border border-neutral-200 bg-white p-2 text-left shadow-lg"
        >
          <div className="flex gap-1.5 p-1">
            <input
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  create();
                }
              }}
              placeholder="New phase name"
              className="h-8 min-w-0 flex-1 rounded-lg border border-neutral-200 px-2.5 text-[13px] outline-none focus:border-neutral-400"
            />
            <Button type="button" onClick={create} disabled={!name.trim()} className="h-8 px-2.5 text-xs">
              Add
            </Button>
          </div>
          {available.length ? (
            <>
              <p className="px-2 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-neutral-400">Or insert</p>
              <ul className="max-h-48 overflow-y-auto">
                {available.map((phase) => (
                  <li key={phase.phaseKey}>
                    <button
                      type="button"
                      onClick={() => onInsertExisting(phase.phaseKey)}
                      className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-[13px] text-neutral-800 hover:bg-neutral-100"
                    >
                      {phase.name}
                      {phase.isStandard ? <span className="text-[10px] text-neutral-400">standard</span> : null}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function TagInput({ placeholder, onAdd }: { placeholder: string; onAdd: (value: string) => void }) {
  const [value, setValue] = useState("");

  return (
    <input
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={(event) => {
        if ((event.key === "Enter" || event.key === ",") && value.trim()) {
          event.preventDefault();
          onAdd(value.trim());
          setValue("");
        }
      }}
      onBlur={() => {
        if (value.trim()) {
          onAdd(value.trim());
          setValue("");
        }
      }}
      placeholder={placeholder}
      className="h-8 min-w-40 flex-1 rounded-lg border border-transparent bg-transparent px-2 text-[13px] outline-none placeholder:text-neutral-400 focus:border-neutral-200 focus:bg-white"
    />
  );
}

export function ServiceTemplateBuilderForm({ source = "templates", initial }: ServiceTemplateBuilderFormProps) {
  const isEditing = Boolean(initial?.templateId);
  const [templateName, setTemplateName] = useState(initial?.name ?? "");
  const [catalog, setCatalog] = useState<TemplatePhaseDefinition[]>(() => {
    const custom = (initial?.phases ?? []).filter((phase) => !STANDARD_PHASES.some((standard) => standard.phaseKey === phase.phaseKey));
    // Initial phases win so edited names/document settings carry over.
    const standard = STANDARD_PHASES.map((phase) => initial?.phases.find((item) => item.phaseKey === phase.phaseKey) ?? phase);
    return [...standard, ...custom];
  });
  const [timeline, setTimeline] = useState<string[]>(() => (initial?.phases ?? []).map((phase) => phase.phaseKey));
  const [dragged, setDragged] = useState<string | null>(null);
  const [dropSlot, setDropSlot] = useState<number | null>(null);
  const [openSlot, setOpenSlot] = useState<number | null>(null);
  const [libraryDropActive, setLibraryDropActive] = useState(false);
  const [deliverableTypes, setDeliverableTypes] = useState<string[]>(initial?.deliverableTypes ?? []);
  const [presets, setPresets] = useState<ResponsibilityPreset[]>(initial?.responsibilityPresets ?? []);
  const [presetOwner, setPresetOwner] = useState<ResponsibilityOwner>("agency");

  const timelinePhases = useMemo(
    () => timeline.map((key) => catalog.find((phase) => phase.phaseKey === key)).filter((phase): phase is TemplatePhaseDefinition => Boolean(phase)),
    [catalog, timeline]
  );
  const available = useMemo(() => catalog.filter((phase) => !timeline.includes(phase.phaseKey)), [catalog, timeline]);

  const resetDrag = () => {
    setDragged(null);
    setDropSlot(null);
    setLibraryDropActive(false);
  };

  const insertAt = (phaseKey: string, index: number) => {
    setTimeline((current) => {
      const currentIndex = current.indexOf(phaseKey);
      const next = current.filter((item) => item !== phaseKey);
      const target = currentIndex !== -1 && currentIndex < index ? index - 1 : index;
      next.splice(Math.max(0, Math.min(target, next.length)), 0, phaseKey);
      return next;
    });
    setOpenSlot(null);
    resetDrag();
  };

  const createAt = (name: string, index: number) => {
    const phaseKey = uniquePhaseKey(name, catalog.map((phase) => phase.phaseKey));
    setCatalog((current) => [...current, { name, phaseKey, allowsDocuments: true, isStandard: false }]);
    insertAt(phaseKey, index);
  };

  const removeFromTimeline = (phaseKey: string) => {
    setTimeline((current) => current.filter((item) => item !== phaseKey));
    resetDrag();
  };

  const deleteCustomPhase = (phaseKey: string) => {
    setCatalog((current) => current.filter((phase) => phase.phaseKey !== phaseKey));
    setTimeline((current) => current.filter((item) => item !== phaseKey));
  };

  const toggleDocuments = (phaseKey: string) => {
    setCatalog((current) => current.map((phase) => (phase.phaseKey === phaseKey ? { ...phase, allowsDocuments: !phase.allowsDocuments } : phase)));
  };

  const slotHandlers = (index: number) => ({
    dropActive: dropSlot === index,
    onDragOver: (event: DragEvent<HTMLDivElement>) => {
      if (!dragged) {
        return;
      }

      event.preventDefault();
      setDropSlot(index);
      setLibraryDropActive(false);
    },
    onDrop: () => (dragged ? insertAt(dragged, index) : undefined),
    open: openSlot === index,
    onOpen: () => setOpenSlot(index),
    onClose: () => setOpenSlot(null),
    onInsertExisting: (phaseKey: string) => insertAt(phaseKey, index),
    onCreate: (name: string) => createAt(name, index),
    available
  });

  const cancelHref = source === "project-draft" ? "/admin/projects?resumeDraft=1" : "/admin/templates";

  return (
    <ActionForm action={isEditing ? updateServiceTemplate : createServiceTemplate} className="space-y-8">
      <input type="hidden" name="source" value={source} />
      {initial?.templateId ? <input type="hidden" name="templateId" value={initial.templateId} /> : null}
      {timelinePhases.map((phase) => (
        <input key={phase.phaseKey} type="hidden" name="phaseDefinition" value={JSON.stringify(phase)} />
      ))}
      {deliverableTypes.map((type) => (
        <input key={type} type="hidden" name="deliverableType" value={type} />
      ))}
      {presets.map((preset) => (
        <input key={preset.title} type="hidden" name="responsibilityPreset" value={JSON.stringify(preset)} />
      ))}

      {/* Name */}
      <label className="block max-w-sm space-y-1.5">
        <span className="text-xs font-medium text-neutral-600">Template name</span>
        <input
          name="templateName"
          value={templateName}
          onChange={(event) => setTemplateName(event.target.value)}
          placeholder="e.g. Event launch sprint"
          className="h-10 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm outline-none focus:border-neutral-400"
        />
      </label>

      {/* Timeline */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold text-neutral-900">Timeline</h2>
            <p className="mt-1 text-[13px] text-neutral-500">Click a + to add a phase there, or drag phases to reorder. Drag one back to the library to remove it.</p>
          </div>
          {!timeline.length ? (
            <Button
              type="button"
              variant="outline"
              className="h-8 gap-1.5 px-3 text-xs"
              onClick={() => setTimeline(STANDARD_PHASES.map((phase) => phase.phaseKey))}
            >
              <Sparkles className="size-3.5" aria-hidden="true" />
              Start from the standard 6 phases
            </Button>
          ) : null}
        </div>

        <div className="overflow-x-auto rounded-2xl border border-neutral-200 bg-neutral-50/60 p-4 pb-6">
          <div className="relative md:w-max md:min-w-full">
            {timelinePhases.length ? (
              <div className="pointer-events-none absolute left-6 right-6 top-1/2 hidden h-[3px] -translate-y-1/2 overflow-hidden rounded-full bg-gradient-to-r from-slate-200 via-slate-300 to-slate-200 md:block" aria-hidden="true">
                <span className="animate-template-flow-x absolute left-0 top-1/2 h-5 w-44 -translate-y-1/2 rounded-full bg-sky-300/90 blur-[11px]" />
              </div>
            ) : null}
            <div className="relative z-10 flex flex-col gap-2 md:flex-row md:items-stretch">
              <InsertSlot index={0} wide={!timelinePhases.length} {...slotHandlers(0)} />
              {timelinePhases.map((phase, index) => (
                <Fragment key={phase.phaseKey}>
                  <div
                    draggable
                    onDragStart={() => setDragged(phase.phaseKey)}
                    onDragEnd={resetDrag}
                    className={cn(
                      "group relative flex cursor-grab items-center gap-2 rounded-xl border border-neutral-200 bg-white py-2.5 pl-2 pr-3 shadow-sm active:cursor-grabbing md:w-40 md:flex-col md:items-center md:px-3 md:py-3 md:text-center",
                      dragged === phase.phaseKey && "opacity-40"
                    )}
                  >
                    <GripVertical className="size-4 shrink-0 text-neutral-300 md:hidden" aria-hidden="true" />
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-sky-300 bg-sky-50 text-[11px] font-semibold text-sky-800">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 text-[13px] font-semibold leading-4 text-neutral-900">{phase.name}</span>
                    <span className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleDocuments(phase.phaseKey)}
                        aria-pressed={phase.allowsDocuments}
                        title={phase.allowsDocuments ? "Documents can be grouped under this phase (click to turn off)" : "No document group for this phase (click to turn on)"}
                        className={cn(
                          "flex size-6 items-center justify-center rounded-md transition-colors",
                          phase.allowsDocuments ? "text-sky-700 hover:bg-sky-50" : "text-neutral-300 hover:bg-neutral-100 hover:text-neutral-500"
                        )}
                      >
                        <FileText className="size-3.5" aria-hidden="true" />
                        <span className="sr-only">Toggle documents for {phase.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromTimeline(phase.phaseKey)}
                        title={`Remove ${phase.name} from the timeline`}
                        className="flex size-6 items-center justify-center rounded-md text-neutral-300 transition-colors hover:bg-neutral-100 hover:text-neutral-700"
                      >
                        <X className="size-3.5" aria-hidden="true" />
                        <span className="sr-only">Remove {phase.name}</span>
                      </button>
                    </span>
                  </div>
                  <InsertSlot index={index + 1} wide={index === timelinePhases.length - 1} {...slotHandlers(index + 1)} />
                </Fragment>
              ))}
            </div>
            {!timelinePhases.length ? (
              <p className="mt-2 text-center text-[13px] text-neutral-500">Empty timeline. Click + to add the first phase, or start from the standard phases.</p>
            ) : null}
          </div>
        </div>

        {/* Library */}
        <div
          onDragOver={(event) => {
            if (dragged && timeline.includes(dragged)) {
              event.preventDefault();
              setLibraryDropActive(true);
              setDropSlot(null);
            }
          }}
          onDragLeave={() => setLibraryDropActive(false)}
          onDrop={(event) => {
            event.preventDefault();

            if (dragged) {
              removeFromTimeline(dragged);
            }
          }}
          className={cn(
            "flex flex-wrap items-center gap-1.5 rounded-xl border border-dashed px-3 py-2 transition-colors",
            libraryDropActive ? "border-sky-400 bg-sky-50" : "border-neutral-200"
          )}
        >
          <span className="mr-1 text-[11px] font-medium uppercase tracking-wide text-neutral-400">Library</span>
          {available.length ? (
            available.map((phase) => (
              <span
                key={phase.phaseKey}
                draggable
                onDragStart={() => setDragged(phase.phaseKey)}
                onDragEnd={resetDrag}
                className="inline-flex cursor-grab items-center gap-1 rounded-full border border-neutral-200 bg-white py-0.5 pl-1 pr-1.5 text-xs text-neutral-700 active:cursor-grabbing"
              >
                <button
                  type="button"
                  onClick={() => insertAt(phase.phaseKey, timeline.length)}
                  title={`Add ${phase.name} to the end`}
                  className="flex items-center gap-1 rounded-full px-1.5 py-0.5 hover:bg-neutral-100"
                >
                  <Plus className="size-3" aria-hidden="true" />
                  {phase.name}
                </button>
                {!phase.isStandard ? (
                  <button
                    type="button"
                    onClick={() => deleteCustomPhase(phase.phaseKey)}
                    title={`Delete ${phase.name}`}
                    className="rounded-full p-0.5 text-neutral-300 hover:bg-red-50 hover:text-red-600"
                  >
                    <X className="size-3" aria-hidden="true" />
                    <span className="sr-only">Delete {phase.name}</span>
                  </button>
                ) : null}
              </span>
            ))
          ) : (
            <span className="text-xs text-neutral-400">Every phase is in the timeline. Drag one here to remove it.</span>
          )}
        </div>
      </section>

      {/* Suggestions */}
      <section className="space-y-4">
        <div>
          <h2 className="text-[15px] font-semibold text-neutral-900">Suggestions <span className="text-[13px] font-normal text-neutral-400">(optional)</span></h2>
          <p className="mt-1 text-[13px] text-neutral-500">Offered as quick picks on projects that use this template.</p>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-neutral-600">Deliverable types</p>
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-neutral-200 bg-white p-1.5">
            {deliverableTypes.map((type) => (
              <span key={type} className="inline-flex items-center gap-1 rounded-full bg-neutral-100 py-0.5 pl-2.5 pr-1 text-xs text-neutral-700">
                {type}
                <button type="button" onClick={() => setDeliverableTypes((current) => current.filter((item) => item !== type))} className="rounded-full p-0.5 hover:bg-neutral-200">
                  <X className="size-3" aria-hidden="true" />
                  <span className="sr-only">Remove {type}</span>
                </button>
              </span>
            ))}
            <TagInput
              placeholder="Type and press Enter, e.g. Reels"
              onAdd={(value) => setDeliverableTypes((current) => (current.some((item) => item.toLowerCase() === value.toLowerCase()) ? current : [...current, value]))}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-neutral-600">Responsibilities</p>
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-neutral-200 bg-white p-1.5">
            {presets.map((preset) => (
              <span key={preset.title} className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 py-0.5 pl-2.5 pr-1 text-xs text-neutral-700">
                <span className={cn("size-1.5 rounded-full", ownerDot[preset.owner])} title={preset.owner} aria-hidden="true" />
                {preset.title}
                <button type="button" onClick={() => setPresets((current) => current.filter((item) => item.title !== preset.title))} className="rounded-full p-0.5 hover:bg-neutral-200">
                  <X className="size-3" aria-hidden="true" />
                  <span className="sr-only">Remove {preset.title}</span>
                </button>
              </span>
            ))}
            <select
              value={presetOwner}
              onChange={(event) => setPresetOwner(event.target.value as ResponsibilityOwner)}
              aria-label="Owner for the next responsibility"
              className="h-7 rounded-lg border border-neutral-200 bg-white px-1.5 text-xs"
            >
              {RESPONSIBILITY_OWNERS.map((owner) => (
                <option key={owner.value} value={owner.value}>
                  {owner.label}
                </option>
              ))}
            </select>
            <TagInput
              placeholder="Type and press Enter, e.g. Publishing"
              onAdd={(value) =>
                value.length >= 2 &&
                setPresets((current) => (current.some((item) => item.title.toLowerCase() === value.toLowerCase()) ? current : [...current, { title: value, owner: presetOwner }]))
              }
            />
          </div>
        </div>
      </section>

      <style jsx>{`
        .animate-template-flow-x {
          animation: template-flow-x 2.4s linear infinite;
        }

        @keyframes template-flow-x {
          0% {
            transform: translate(-120%, -50%);
          }

          100% {
            transform: translate(700%, -50%);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .animate-template-flow-x {
            animation: none;
            display: none;
          }
        }
      `}</style>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-4">
        <p className="text-[13px] text-neutral-500">
          {timelinePhases.length ? `${timelinePhases.length} phase${timelinePhases.length === 1 ? "" : "s"} in the timeline.` : "Add at least one phase to save."}
        </p>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={cancelHref} variant="ghost">
            Cancel
          </ButtonLink>
          <SubmitButton disabled={templateName.trim().length < 2 || !timelinePhases.length}>
            {isEditing ? "Save changes" : "Save template"}
          </SubmitButton>
        </div>
      </div>
    </ActionForm>
  );
}
