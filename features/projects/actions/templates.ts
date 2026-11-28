"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ActionError, type ActionResult } from "@/lib/actions/result";
import { check, getTeamContext, parseForm, runAction, uuidSchema } from "./context";

const serviceTemplateSchema = z.object({
  templateName: z.string().min(2).max(120),
  source: z.enum(["templates", "project-draft"]).default("templates"),
  phaseDefinitions: z
    .array(
      z.object({
        name: z.string().min(1).max(120),
        phaseKey: z.string().min(1).max(120),
        allowsDocuments: z.boolean(),
        isStandard: z.boolean().optional()
      })
    )
    .min(1)
});

function slugifyTemplateName(value: string) {
  const slug = value
    .toLowerCase()
    .trim()
    .replaceAll("&", "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || "service-template";
}

async function getUniqueTemplateSlug(supabase: any, organizationId: string, templateName: string) {
  const baseSlug = slugifyTemplateName(templateName);
  const { data, error } = await supabase
    .from("project_templates")
    .select("slug")
    .eq("organization_id", organizationId)
    .like("slug", `${baseSlug}%`);

  check(error);

  const existingSlugs = new Set((data ?? []).map((item: { slug: string }) => item.slug));

  if (!existingSlugs.has(baseSlug)) {
    return baseSlug;
  }

  let suffix = 2;

  while (existingSlugs.has(`${baseSlug}-${suffix}`)) {
    suffix += 1;
  }

  return `${baseSlug}-${suffix}`;
}

export async function createServiceTemplate(formData: FormData): Promise<ActionResult> {
  let destination = "/admin/templates?created=service-template";

  const result = await runAction(async () => {
    const parsedPhaseDefinitions = formData
      .getAll("phaseDefinition")
      .map(String)
      .flatMap((value) => {
        try {
          return [JSON.parse(value)];
        } catch {
          return [];
        }
      });
    const data = parseForm(
      serviceTemplateSchema,
      {
        templateName: formData.get("templateName"),
        source: formData.get("source") === "project-draft" ? "project-draft" : "templates",
        phaseDefinitions: parsedPhaseDefinitions
      },
      "Give the template a name and add at least one macro phase."
    );

    const { supabase, profile } = await getTeamContext();
    const uniquePhaseDefinitions = data.phaseDefinitions.filter(
      (phase, index, values) => values.findIndex((item) => item.phaseKey === phase.phaseKey) === index
    );

    if (!uniquePhaseDefinitions.length) {
      throw new ActionError("Add at least one macro phase before saving the template.");
    }

    const slug = await getUniqueTemplateSlug(supabase, profile.organization_id, data.templateName);
    const { data: template, error } = await supabase
      .from("project_templates")
      .insert({
        organization_id: profile.organization_id,
        name: data.templateName,
        slug,
        description: null,
        supports_calendar: false,
        default_phases: uniquePhaseDefinitions,
        deliverable_type_suggestions: [],
        responsibility_presets: []
      })
      .select("id")
      .single();

    check(error);

    revalidatePath("/admin/templates");
    revalidatePath("/admin/projects");

    if (data.source === "project-draft") {
      destination = `/admin/projects?templateId=${template.id}&templateCreated=1`;
    }

    return "Template saved.";
  });

  if (result?.ok) {
    redirect(destination);
  }

  return result;
}

export async function deleteServiceTemplate(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const templateId = parseForm(uuidSchema, formData.get("templateId"), "That template couldn't be found.");
    const { supabase, profile } = await getTeamContext();
    const { error, count } = await supabase
      .from("project_templates")
      .delete({ count: "exact" })
      .eq("id", templateId)
      .eq("organization_id", profile.organization_id);

    check(error);

    if (!count) {
      throw new ActionError("Only custom templates can be deleted.");
    }

    revalidatePath("/admin/templates");
    revalidatePath("/admin/projects");
    return "Template deleted.";
  });
}
