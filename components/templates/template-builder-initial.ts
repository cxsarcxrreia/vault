import { resolveResponsibilityPresets } from "@/features/projects/responsibilities";
import type { ProjectTemplate } from "@/types/domain";
import type { TemplateBuilderInitial } from "./service-template-builder-form";

/** Builder prefill for editing a template, or for duplicating any template into a new custom one. */
export function toBuilderInitial(template: ProjectTemplate, mode: "edit" | "duplicate"): TemplateBuilderInitial {
  return {
    templateId: mode === "edit" ? template.id : undefined,
    name: mode === "edit" ? template.name : `${template.name} (copy)`,
    phases: template.phaseDefinitions,
    deliverableTypes: template.deliverableTypeSuggestions,
    responsibilityPresets:
      mode === "edit" && template.isCustom
        ? template.responsibilityPresets
        : resolveResponsibilityPresets({ slug: template.slug, presets: template.responsibilityPresets })
  };
}
