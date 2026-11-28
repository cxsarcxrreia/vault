"use server";

import { z } from "zod";
import { DEFAULT_DOCUMENT_PHASE_KEY, normalizeDocumentPhaseKey } from "@/features/documents/phases";
import type { ActionResult } from "@/lib/actions/result";
import { check, getProjectContext, parseForm, revalidateProject, runAction, uuidSchema } from "./context";

const documentSchema = z.object({
  projectId: uuidSchema,
  title: z.string().min(2).max(160),
  documentType: z.string().min(2).max(80),
  phaseKey: z
    .string()
    .transform((value) => normalizeDocumentPhaseKey(value) ?? DEFAULT_DOCUMENT_PHASE_KEY)
    .default(DEFAULT_DOCUMENT_PHASE_KEY),
  externalUrl: z.string().url(),
  visibleToClient: z.boolean()
});

const deleteDocumentSchema = z.object({
  projectId: uuidSchema,
  documentId: uuidSchema
});

export async function createProjectDocument(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const data = parseForm(
      documentSchema,
      {
        projectId: formData.get("projectId"),
        title: formData.get("title"),
        documentType: formData.get("documentType"),
        phaseKey: formData.get("phaseKey") || DEFAULT_DOCUMENT_PHASE_KEY,
        externalUrl: formData.get("externalUrl"),
        visibleToClient: formData.get("visibleToClient") === "1"
      },
      "Check the document title, type and link (it must start with https://)."
    );
    const { supabase } = await getProjectContext(data.projectId, { editable: true });
    const { error } = await supabase.from("documents").insert({
      project_id: data.projectId,
      title: data.title,
      document_type: data.documentType,
      phase_key: data.phaseKey,
      external_url: data.externalUrl,
      visible_to_client: data.visibleToClient
    });

    check(error);
    revalidateProject(data.projectId);
    return `"${data.title}" added.`;
  });
}

export async function deleteProjectDocument(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const data = parseForm(
      deleteDocumentSchema,
      { projectId: formData.get("projectId"), documentId: formData.get("documentId") },
      "That document couldn't be found."
    );
    const { supabase } = await getProjectContext(data.projectId, { editable: true });
    const { error } = await supabase.from("documents").delete().eq("id", data.documentId).eq("project_id", data.projectId);

    check(error);
    revalidateProject(data.projectId);
    return "Document deleted.";
  });
}
