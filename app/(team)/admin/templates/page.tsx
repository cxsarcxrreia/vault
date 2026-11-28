import Link from "next/link";
import { CalendarDays, ChevronDown, Copy, MoreHorizontal, Pencil, Plus } from "lucide-react";
import { AppWorkspace, WorkspaceHeader } from "@/components/layout/app-workspace";
import { ActionForm } from "@/components/shared/action-form";
import { ConfirmSubmitButton } from "@/components/shared/confirm-submit-button";
import { SetupRequired } from "@/components/shared/setup-required";
import { ButtonLink } from "@/components/ui/button";
import { PopoverMenu } from "@/components/ui/popover-menu";
import { deleteServiceTemplate } from "@/features/projects/actions/templates";
import { getProjectTemplates } from "@/features/projects/queries";
import { hasStandardResponsibilityPresets, resolveResponsibilityPresets } from "@/features/projects/responsibilities";
import type { ProjectTemplate } from "@/types/domain";

function plural(count: number, singular: string, pluralForm = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

function TemplateRow({ template }: { template: ProjectTemplate }) {
  const presets =
    template.responsibilityPresets.length || hasStandardResponsibilityPresets(template.slug)
      ? resolveResponsibilityPresets({ slug: template.slug, presets: template.responsibilityPresets })
      : [];
  const hasDetails = template.deliverableTypeSuggestions.length > 0 || presets.length > 0;

  return (
    <li className="rounded-2xl border border-neutral-200 bg-white">
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[14px] font-semibold text-neutral-900">{template.name}</h2>
            <span className="rounded-full border border-neutral-200 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-neutral-500">
              {template.isCustom ? "Custom" : "Standard"}
            </span>
            {template.supportsCalendar ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-sky-700">
                <CalendarDays className="size-3" aria-hidden="true" />
                Calendar
              </span>
            ) : null}
          </div>

          <ol className="flex flex-wrap items-center gap-x-1 gap-y-1 text-[12px] text-neutral-600" aria-label="Phases">
            {template.phaseDefinitions.map((phase, index) => (
              <li key={phase.phaseKey} className="flex items-center gap-1">
                {/* Alternate gray / soft blue (the app's sky accent) so neighbouring phases are easy to tell apart. */}
                <span
                  className={
                    index % 2 === 0
                      ? "rounded-md border border-neutral-200 bg-neutral-100 px-1.5 py-0.5 text-neutral-700"
                      : "rounded-md border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-sky-800"
                  }
                >
                  {phase.name}
                </span>
                {index < template.phaseDefinitions.length - 1 ? <span className="text-neutral-300" aria-hidden="true">→</span> : null}
              </li>
            ))}
          </ol>

          <p className="text-[11px] text-neutral-400">
            {plural(template.phaseDefinitions.length, "phase")} · {plural(template.deliverableTypeSuggestions.length, "deliverable type")} ·{" "}
            {plural(presets.length, "responsibility", "responsibilities")}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <ButtonLink href={`/admin/projects?new=1&templateId=${template.id}`} variant="outline" className="h-8 px-3 text-xs">
            Use
          </ButtonLink>
          {template.isCustom ? (
            <ButtonLink href={`/admin/templates/${template.id}/edit`} variant="ghost" className="h-8 gap-1.5 px-2.5 text-xs">
              <Pencil className="size-3.5" aria-hidden="true" />
              Edit
            </ButtonLink>
          ) : null}
          <ButtonLink href={`/admin/templates/new?from=${template.id}`} variant="ghost" className="h-8 gap-1.5 px-2.5 text-xs">
            <Copy className="size-3.5" aria-hidden="true" />
            Duplicate
          </ButtonLink>
          {template.isCustom ? (
            <PopoverMenu
              label="More template actions"
              triggerClassName="size-8 justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800"
              trigger={<MoreHorizontal className="size-4" aria-hidden="true" />}
            >
              <ActionForm action={deleteServiceTemplate}>
                <input type="hidden" name="templateId" value={template.id} />
                <ConfirmSubmitButton
                  triggerLabel="Delete template"
                  title={`Delete "${template.name}"?`}
                  description="Projects already created from it keep their timeline. This can't be undone."
                  confirmLabel="Delete template"
                  triggerVariant="ghost"
                  confirmVariant="danger"
                  className="h-auto w-full justify-start rounded-lg px-3 py-2 text-[13px] font-normal text-red-700 hover:bg-red-50"
                />
              </ActionForm>
            </PopoverMenu>
          ) : null}
        </div>
      </div>

      {hasDetails ? (
        <details className="smooth-details group border-t border-neutral-100">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 px-4 py-2 text-[12px] text-neutral-500 hover:text-neutral-900 [&::-webkit-details-marker]:hidden">
            <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />
            Suggestions
          </summary>
          <div className="grid gap-4 px-4 pb-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">Deliverable types</p>
              <div className="flex flex-wrap gap-1">
                {template.deliverableTypeSuggestions.length ? (
                  template.deliverableTypeSuggestions.map((item) => (
                    <span key={item} className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-700">
                      {item}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-neutral-400">None</span>
                )}
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">Responsibilities</p>
              <div className="flex flex-wrap gap-1">
                {presets.length ? (
                  presets.map((item) => (
                    <span key={item.title} className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-700">
                      {item.title}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-neutral-400">None</span>
                )}
              </div>
            </div>
          </div>
        </details>
      ) : null}
    </li>
  );
}

export default async function TemplatesPage() {
  const result = await getProjectTemplates();
  const custom = result.data.filter((template) => template.isCustom);
  const standard = result.data.filter((template) => !template.isCustom);

  return (
    <AppWorkspace>
      <WorkspaceHeader
        label="Team"
        title="Templates"
        meta="A template is a service's phase timeline plus suggested deliverables and responsibilities. Pick one when you create a project."
        actions={
          <ButtonLink href="/admin/templates/new" className="h-9 gap-1.5 text-[13px]">
            <Plus className="size-4" aria-hidden="true" />
            New template
          </ButtonLink>
        }
      />
      {result.setupRequired ? <SetupRequired message={result.error} /> : null}

      <section className="space-y-3">
        <h2 className="text-[13px] font-semibold text-neutral-900">Your templates</h2>
        {custom.length ? (
          <ul className="space-y-2.5">
            {custom.map((template) => (
              <TemplateRow key={template.id} template={template} />
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-neutral-200 px-4 py-5 text-[13px] text-neutral-500">
            No custom templates yet. <Link href="/admin/templates/new" className="font-medium text-neutral-900 underline">Create one</Link> or duplicate a standard template below to adapt it.
          </p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-[13px] font-semibold text-neutral-900">Standard templates</h2>
        <ul className="space-y-2.5">
          {standard.map((template) => (
            <TemplateRow key={template.id} template={template} />
          ))}
        </ul>
      </section>
    </AppWorkspace>
  );
}
