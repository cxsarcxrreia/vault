"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, X } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { createDraftProject } from "@/features/projects/actions/lifecycle";
import { PROJECT_LIMIT_COUNT_DESCRIPTION, type PlanUsageSummary } from "@/features/plans/constants";
import { RESPONSIBILITY_OWNERS, getStarterResponsibilityRows } from "@/features/projects/responsibilities";
import type { ProjectTemplate } from "@/types/domain";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

const CUSTOM_TEMPLATE_VALUE = "__custom__";
const DRAFT_PROJECT_STORAGE_KEY = "vault:draft-project-template-builder";

type DraftResponsibilityRow = {
  title: string;
  owner: string;
  notes: string;
  assignee?: string;
};

const ownerDot: Record<string, string> = {
  agency: "bg-sky-500",
  client: "bg-amber-500",
  shared: "bg-emerald-500",
  external: "bg-violet-500"
};

type StoredDraftProjectState = {
  projectName: string;
  clientName: string;
  clientEmail: string;
  templateId: string;
  serviceType: string;
  startsOn: string;
  endsOn: string;
  summary: string;
  includeResponsibilities: boolean;
  responsibilities: DraftResponsibilityRow[];
};

function getDefaultResponsibilityRows(template?: ProjectTemplate): DraftResponsibilityRow[] {
  return getStarterResponsibilityRows(template ? { slug: template.slug, presets: template.responsibilityPresets } : undefined).map((row) => ({
    title: row.title,
    owner: row.owner,
    notes: row.notes ?? ""
  }));
}

export function DraftProjectForm({
  templates,
  planUsage
}: {
  templates: ProjectTemplate[];
  planUsage?: PlanUsageSummary;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const templateIdFromQuery = searchParams.get("templateId") ?? "";
  const templateCreated = searchParams.get("templateCreated") === "1";
  const resumeDraft = searchParams.get("resumeDraft") === "1";
  const openRequested = searchParams.get("new") === "1";

  const [projectName, setProjectName] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [templateId, setTemplateId] = useState(templateIdFromQuery);
  const [serviceType, setServiceType] = useState("");
  const [startsOn, setStartsOn] = useState("");
  const [endsOn, setEndsOn] = useState("");
  const [budget, setBudget] = useState("");
  const [summary, setSummary] = useState("");
  const [includeResponsibilities, setIncludeResponsibilities] = useState(false);
  const [responsibilityRows, setResponsibilityRows] = useState<DraftResponsibilityRow[]>(() => getDefaultResponsibilityRows());
  // Once the starter rows are edited by hand, changing the template no longer replaces them.
  const [rowsCustomized, setRowsCustomized] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const raw = window.sessionStorage.getItem(DRAFT_PROJECT_STORAGE_KEY);
    const shouldRestoreDraft = resumeDraft || Boolean(templateIdFromQuery) || templateCreated;
    let animationFrameId = 0;

    if (openRequested && detailsRef.current) {
      detailsRef.current.open = true;
    }

    if (!shouldRestoreDraft) {
      if (raw) {
        window.sessionStorage.removeItem(DRAFT_PROJECT_STORAGE_KEY);
      }

      return;
    }

    if (raw) {
      try {
        const savedState = JSON.parse(raw) as StoredDraftProjectState;
        animationFrameId = window.requestAnimationFrame(() => {
          setProjectName(savedState.projectName ?? "");
          setClientName(savedState.clientName ?? "");
          setClientEmail(savedState.clientEmail ?? "");
          setTemplateId(templateIdFromQuery || savedState.templateId || "");
          setServiceType(savedState.serviceType ?? "");
          setStartsOn(savedState.startsOn ?? "");
          setEndsOn(savedState.endsOn ?? "");
          setSummary(savedState.summary ?? "");
          setIncludeResponsibilities(Boolean(savedState.includeResponsibilities));
          setResponsibilityRows(savedState.responsibilities?.length ? savedState.responsibilities : getDefaultResponsibilityRows());
        });
      } catch {
        window.sessionStorage.removeItem(DRAFT_PROJECT_STORAGE_KEY);
      }
    } else if (templateIdFromQuery) {
      animationFrameId = window.requestAnimationFrame(() => {
        setTemplateId(templateIdFromQuery);
        setResponsibilityRows(getDefaultResponsibilityRows(templates.find((template) => template.id === templateIdFromQuery)));
      });
    }

    if ((raw || templateIdFromQuery || templateCreated || resumeDraft) && detailsRef.current) {
      detailsRef.current.open = true;
    }

    return () => {
      if (animationFrameId) {
        window.cancelAnimationFrame(animationFrameId);
      }
    };
  }, [openRequested, resumeDraft, templateCreated, templateIdFromQuery, templates]);

  const persistDraftState = () => {
    if (typeof window === "undefined") {
      return;
    }

    const payload: StoredDraftProjectState = {
      projectName,
      clientName,
      clientEmail,
      templateId: "",
      serviceType,
      startsOn,
      endsOn,
      summary,
      includeResponsibilities,
      responsibilities: responsibilityRows
    };

    window.sessionStorage.setItem(DRAFT_PROJECT_STORAGE_KEY, JSON.stringify(payload));
  };

  const clearPersistedDraftState = () => {
    if (typeof window === "undefined") {
      return;
    }

    window.sessionStorage.removeItem(DRAFT_PROJECT_STORAGE_KEY);
  };

  const handleResponsibilityChange = (index: number, field: keyof DraftResponsibilityRow, value: string) => {
    setRowsCustomized(true);
    setResponsibilityRows((current) =>
      current.map((row, rowIndex) => (rowIndex === index ? { ...row, [field]: value } : row))
    );
  };

  const handleTemplateChange = (nextTemplateId: string) => {
    setTemplateId(nextTemplateId);

    if (!rowsCustomized) {
      setResponsibilityRows(getDefaultResponsibilityRows(templates.find((template) => template.id === nextTemplateId)));
    }
  };

  const removeResponsibilityRow = (index: number) => {
    setRowsCustomized(true);
    setResponsibilityRows((current) => current.filter((_, rowIndex) => rowIndex !== index));
  };

  const addResponsibilityRow = () => {
    setRowsCustomized(true);
    setResponsibilityRows((current) => [...current, { title: "", owner: "agency", notes: "", assignee: "" }]);
  };

  if (planUsage?.isLimitReached) {
    return (
      <Card className="rounded-2xl border-neutral-200 shadow-none">
        <CardHeader>
          <h2 className="font-semibold">Project limit reached</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {planUsage.planName} is currently at {planUsage.usageLabel}. Archive a completed project or upgrade before creating another draft.
          </p>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <p className="text-sm text-muted-foreground">{PROJECT_LIMIT_COUNT_DESCRIPTION}</p>
          <ButtonLink href="/admin/billing" variant="outline" className="shrink-0">
            View upgrade options
          </ButtonLink>
        </CardContent>
      </Card>
    );
  }

  return (
    <details
      ref={detailsRef}
      className="smooth-details group rounded-xl border border-dashed bg-background transition-colors open:border-solid open:bg-card"
    >
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-4 transition-colors hover:bg-muted/50 [&::-webkit-details-marker]:hidden">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full border bg-muted text-muted-foreground transition-colors group-open:bg-primary group-open:text-primary-foreground">
          <Plus className="size-4 transition-transform group-open:rotate-45" aria-hidden="true" />
        </span>
        <span className="font-semibold">Create draft project</span>
      </summary>
      <Card className="border-x-0 border-b-0 shadow-none">
        <CardHeader>
          <h2 className="font-semibold">Create draft project</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Drafts stay internal until payment is confirmed and the team activates the portal.
          </p>
          {planUsage ? (
            <p className="mt-2 text-xs text-muted-foreground">
              {planUsage.planName} usage: {planUsage.usageLabel}. Archived projects do not count.
            </p>
          ) : null}
        </CardHeader>
        <CardContent>
          <ActionForm
            action={createDraftProject}
            className="grid gap-4 md:grid-cols-2"
            onBeforeSubmit={() => {
              if (templateId !== CUSTOM_TEMPLATE_VALUE) {
                clearPersistedDraftState();
                return true;
              }

              persistDraftState();
              router.push("/admin/templates/new?source=project-draft");
              return false;
            }}
          >
            <label className="space-y-2">
              <span className="text-sm font-medium">Project name</span>
              <input
                name="projectName"
                required
                value={projectName}
                onChange={(event) => setProjectName(event.target.value)}
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              />
            </label>
            <label className="space-y-2">
              <span className="text-sm font-medium">Client name</span>
              <input
                name="clientName"
                required
                value={clientName}
                onChange={(event) => setClientName(event.target.value)}
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              />
            </label>
            <label className="space-y-2">
              <span className="text-sm font-medium">Client email</span>
              <input
                name="clientEmail"
                type="email"
                required
                value={clientEmail}
                onChange={(event) => setClientEmail(event.target.value)}
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              />
            </label>
            <label className="space-y-2">
              <span className="text-sm font-medium">Template</span>
              <select
                name="templateId"
                value={templateId}
                onChange={(event) => handleTemplateChange(event.target.value)}
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="">Undecided / no template</option>
                {templates.map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.name}
                  </option>
                ))}
                <option value={CUSTOM_TEMPLATE_VALUE}>Create custom template</option>
              </select>
              {templateId === CUSTOM_TEMPLATE_VALUE ? (
                <p className="text-xs text-muted-foreground">
                  Saving this draft will first send you to the service template builder. After the template is saved, you will
                  come back here with your draft details kept in place.
                </p>
              ) : null}
            </label>
            <label className="space-y-2">
              <span className="text-sm font-medium">Service type</span>
              <input
                name="serviceType"
                value={serviceType}
                onChange={(event) => setServiceType(event.target.value)}
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-2">
                <span className="text-sm font-medium">Starts on</span>
                <input
                  name="startsOn"
                  type="date"
                  value={startsOn}
                  onChange={(event) => setStartsOn(event.target.value)}
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                />
              </label>
              <label className="space-y-2">
                <span className="text-sm font-medium">Ends on</span>
                <input
                  name="endsOn"
                  type="date"
                  value={endsOn}
                  onChange={(event) => setEndsOn(event.target.value)}
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                />
              </label>
            </div>
            <label className="space-y-2">
              <span className="text-sm font-medium">Budget (€, optional)</span>
              <input
                name="budget"
                inputMode="decimal"
                value={budget}
                onChange={(event) => setBudget(event.target.value)}
                placeholder="e.g. 2400"
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              />
            </label>
            <label className="space-y-2 md:col-span-2">
              <span className="text-sm font-medium">Summary</span>
              <textarea
                name="summary"
                rows={3}
                value={summary}
                onChange={(event) => setSummary(event.target.value)}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              />
            </label>
            <div className="rounded-xl border border-neutral-200 md:col-span-2">
              <label className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3">
                <span>
                  <span className="block text-sm font-medium text-neutral-900">Add who does what now</span>
                  <span className="block text-xs text-neutral-500">
                    {includeResponsibilities
                      ? "Starter rows from the template. Edit, remove or add; the rest can be done later."
                      : "Optional. You can set this up later on the project page."}
                  </span>
                </span>
                <input
                  name="includeResponsibilities"
                  value="1"
                  type="checkbox"
                  checked={includeResponsibilities}
                  onChange={(event) => setIncludeResponsibilities(event.target.checked)}
                  className="size-4 shrink-0 rounded border"
                />
              </label>
              <div className="smooth-collapse" data-open={includeResponsibilities} inert={!includeResponsibilities}>
                <div>
                <div className="space-y-1.5 border-t border-neutral-100 p-3">
                  {responsibilityRows.map((row, index) => (
                    <div key={index} className="flex flex-wrap items-center gap-1.5 sm:flex-nowrap">
                      <input
                        name="responsibilityTitle"
                        value={row.title}
                        onChange={(event) => handleResponsibilityChange(index, "title", event.target.value)}
                        placeholder="Responsibility"
                        aria-label="Responsibility"
                        className="h-8 min-w-0 flex-1 rounded-lg border border-neutral-200 bg-white px-2.5 text-[13px] outline-none focus:border-neutral-400"
                      />
                      <span className="relative flex shrink-0 items-center">
                        <span className={`pointer-events-none absolute left-2.5 size-1.5 rounded-full ${ownerDot[row.owner] ?? "bg-neutral-400"}`} aria-hidden="true" />
                        <select
                          name="responsibilityOwner"
                          value={row.owner}
                          onChange={(event) => handleResponsibilityChange(index, "owner", event.target.value)}
                          aria-label="Owner"
                          className="h-8 rounded-lg border border-neutral-200 bg-white pl-6 pr-2 text-[13px]"
                        >
                          {RESPONSIBILITY_OWNERS.map((owner) => (
                            <option key={owner.value} value={owner.value}>
                              {owner.label}
                            </option>
                          ))}
                        </select>
                      </span>
                      <input
                        name="responsibilityAssignee"
                        value={row.assignee ?? ""}
                        onChange={(event) => handleResponsibilityChange(index, "assignee", event.target.value)}
                        placeholder="Who (optional)"
                        aria-label="Specific person (optional)"
                        className="h-8 w-full min-w-0 rounded-lg border border-neutral-200 bg-white px-2.5 text-[13px] outline-none focus:border-neutral-400 sm:w-36"
                      />
                      <input type="hidden" name="responsibilityNotes" value={row.notes} />
                      <button
                        type="button"
                        onClick={() => removeResponsibilityRow(index)}
                        aria-label={`Remove ${row.title || "row"}`}
                        className="flex size-8 shrink-0 items-center justify-center rounded-lg text-neutral-300 transition-colors hover:bg-neutral-100 hover:text-neutral-700"
                      >
                        <X className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={addResponsibilityRow}
                    className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900"
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                    Add row
                  </button>
                </div>
                </div>
              </div>
            </div>
            <div className="md:col-span-2">
              <SubmitButton pendingLabel="Creating draft…">
                {templateId === CUSTOM_TEMPLATE_VALUE ? "Build custom template" : "Create draft"}
              </SubmitButton>
            </div>
          </ActionForm>
        </CardContent>
      </Card>
    </details>
  );
}
