"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ActionError, type ActionResult } from "@/lib/actions/result";
import { check, getTeamContext, parseForm, responsibilityOwnerSchema, runAction, uuidSchema } from "./context";

const serviceTemplateSchema = z.object({
  templateName: z.string().trim().min(2).max(120),
  source: z.enum(["templates", "project-draft"]).default("templates"),
  phaseDefinitions: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        phaseKey: z.string().min(1).max(120),
        allowsDocuments: z.boolean(),
        isStandard: z.boolean().optional()
      })
    )
    .min(1),
  deliverableTypes: z.array(z.string().trim().min(1).max(80)).max(30),
  responsibilityPresets: z.array(z.object({ title: z.string().trim().min(2).max(120), owner: responsibilityOwnerSchema })).max(30)
});

type ServiceTemplateInput = z.infer<typeof serviceTemplateSchema>;

function parseJsonList(values: FormDataEntryValue[]) {
  return values.map(String).flatMap((value) => {
    try {
      return [JSON.parse(value)];
    } catch {
      return [];
    }
  });
}

/** Reads the builder form. Phase and preset rows arrive as one JSON string per hidden input. */
function readTemplateForm(formData: FormData): ServiceTemplateInput {
  const data = parseForm(
    serviceTemplateSchema,
    {
      templateName: formData.get("templateName"),
      source: formData.get("source") === "project-draft" ? "project-draft" : "templates",
      phaseDefinitions: parseJsonList(formData.getAll("phaseDefinition")),
      deliverableTypes: formData.getAll("deliverableType").map(String),
      responsibilityPresets: parseJsonList(formData.getAll("responsibilityPreset"))
    },
    "Give the template a name and add at least one phase to the timeline."
  );

  const phaseDefinitions = data.phaseDefinitions.filter(
    (phase, index, values) => values.findIndex((item) => item.phaseKey === phase.phaseKey) === index
  );
  const deliverableTypes = Array.from(new Set(data.deliverableTypes.map((value) => value.trim())));
  const responsibilityPresets = data.responsibilityPresets.filter(
    (preset, index, values) => values.findIndex((item) => item.title.toLowerCase() === preset.title.toLowerCase()) === index
  );

  if (!phaseDefinitions.length) {
    throw new ActionError("Add at least one phase to the timeline before saving.");
  }

  return { ...data, phaseDefinitions, deliverableTypes, responsibilityPresets };
}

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

function templateColumns(data: ServiceTemplateInput) {
  return {
    name: data.templateName,
    default_phases: data.phaseDefinitions,
    deliverable_type_suggestions: data.deliverableTypes,
    responsibility_presets: data.responsibilityPresets
  };
}

export async function createServiceTemplate(formData: FormData): Promise<ActionResult> {
  let destination: string | null = null;

  const result = await runAction(async () => {
    const data = readTemplateForm(formData);
    const { supabase, profile } = await getTeamContext();
    const slug = await getUniqueTemplateSlug(supabase, profile.organization_id, data.templateName);
    const { data: template, error } = await supabase
      .from("project_templates")
      .insert({
        organization_id: profile.organization_id,
        slug,
        description: null,
        supports_calendar: false,
        ...templateColumns(data)
      })
      .select("id")
      .single();

    check(error);

    revalidatePath("/admin/templates");
    revalidatePath("/admin/projects");
    destination =
      data.source === "project-draft" ? `/admin/projects?templateId=${template.id}&templateCreated=1` : "/admin/templates?created=service-template";
    return "Template saved.";
  });

  if (destination) {
    redirect(destination);
  }

  return result;
}

/** Updates one of the organization's own templates. Projects already created from it keep their timeline. */
export async function updateServiceTemplate(formData: FormData): Promise<ActionResult> {
  let saved = false;

  const result = await runAction(async () => {
    const templateId = parseForm(uuidSchema, formData.get("templateId"), "That template couldn't be found.");
    const data = readTemplateForm(formData);
    const { supabase, profile } = await getTeamContext();
    const { error, count } = await supabase
      .from("project_templates")
      .update(templateColumns(data), { count: "exact" })
      .eq("id", templateId)
      .eq("organization_id", profile.organization_id);

    check(error);

    if (!count) {
      throw new ActionError("Only your own templates can be edited. Duplicate a standard template to customize it.");
    }

    revalidatePath("/admin/templates");
    revalidatePath("/admin/projects");
    saved = true;
    return "Template updated.";
  });

  if (saved) {
    redirect("/admin/templates?updated=template-updated");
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
