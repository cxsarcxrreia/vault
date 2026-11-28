"use server";

import { z } from "zod";
import type { ActionResult } from "@/lib/actions/result";
import { check, getProjectContext, parseForm, responsibilityOwnerSchema, revalidateProject, runAction, uuidSchema } from "./context";

const responsibilitySchema = z.object({
  projectId: uuidSchema,
  title: z.string().trim().min(2).max(120),
  owner: responsibilityOwnerSchema,
  notes: z.string().trim().max(600).optional(),
  assigneeName: z.string().trim().max(120).optional()
});

const updateResponsibilitySchema = responsibilitySchema.extend({
  responsibilityId: uuidSchema
});

const deleteResponsibilitySchema = z.object({
  projectId: uuidSchema,
  responsibilityId: uuidSchema
});

function readResponsibility(formData: FormData) {
  return {
    projectId: formData.get("projectId"),
    title: formData.get("title"),
    owner: formData.get("owner"),
    notes: formData.get("notes") || undefined,
    assigneeName: formData.get("assigneeName") || undefined
  };
}

export async function createResponsibilityItem(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const data = parseForm(responsibilitySchema, readResponsibility(formData), "Give the responsibility a name (at least 2 characters).");
    const { supabase } = await getProjectContext(data.projectId, { editable: true });
    const { count } = await supabase
      .from("responsibility_items")
      .select("id", { count: "exact", head: true })
      .eq("project_id", data.projectId);

    const { error } = await supabase.from("responsibility_items").insert({
      project_id: data.projectId,
      title: data.title,
      owner: data.owner,
      notes: data.notes || null,
      assignee_name: data.assigneeName || null,
      position: (count ?? 0) + 1
    });

    check(error);
    revalidateProject(data.projectId);
    return `"${data.title}" added.`;
  });
}

export async function updateResponsibilityItem(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const data = parseForm(
      updateResponsibilitySchema,
      { ...readResponsibility(formData), responsibilityId: formData.get("responsibilityId") },
      "Give the responsibility a name (at least 2 characters)."
    );
    const { supabase } = await getProjectContext(data.projectId, { editable: true });
    const { error } = await supabase
      .from("responsibility_items")
      .update({ title: data.title, owner: data.owner, notes: data.notes || null, assignee_name: data.assigneeName || null })
      .eq("id", data.responsibilityId)
      .eq("project_id", data.projectId);

    check(error);
    revalidateProject(data.projectId);
    return `"${data.title}" saved.`;
  });
}

export async function deleteResponsibilityItem(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const data = parseForm(
      deleteResponsibilitySchema,
      { projectId: formData.get("projectId"), responsibilityId: formData.get("responsibilityId") },
      "That responsibility couldn't be found."
    );
    const { supabase } = await getProjectContext(data.projectId, { editable: true });
    const { error } = await supabase
      .from("responsibility_items")
      .delete()
      .eq("id", data.responsibilityId)
      .eq("project_id", data.projectId);

    check(error);
    revalidateProject(data.projectId);
    return "Responsibility removed.";
  });
}
