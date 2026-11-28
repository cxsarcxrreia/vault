"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getProjectCreationLimitState } from "@/features/plans/usage";
import { ActionError, type ActionResult } from "@/lib/actions/result";
import type { TemplatePhaseDefinition } from "@/types/domain";
import { phaseKeyFromName, templatePhaseDefinitionsFromDefault } from "../template-phases";
import {
  check,
  getProjectContext,
  getTeamContext,
  isProjectArchived,
  isProjectOperating,
  isProjectPaused,
  parseForm,
  recordNotificationEvent,
  responsibilityOwnerSchema,
  revalidateProject,
  runAction,
  syncPrimaryClientMembership,
  uuidSchema
} from "./context";

const draftProjectSchema = z.object({
  projectName: z.string().min(2).max(120),
  clientName: z.string().min(2).max(120),
  clientEmail: z.string().email(),
  templateId: z.string().uuid().optional().or(z.literal("")),
  summary: z.string().max(1000).optional(),
  serviceType: z.string().max(120).optional(),
  startsOn: z.string().optional(),
  endsOn: z.string().optional()
});

const archiveProjectSchema = z.object({
  projectId: uuidSchema,
  archiveReason: z.enum(["completed", "cancelled", "duplicate", "expired"])
});

async function getDefaultPhaseDefinitionsForTemplate(supabase: any, templateId?: string) {
  if (!templateId) {
    return templatePhaseDefinitionsFromDefault(null);
  }

  const { data, error } = await supabase.from("project_templates").select("default_phases").eq("id", templateId).maybeSingle();

  if (error || !data) {
    return templatePhaseDefinitionsFromDefault(null);
  }

  return templatePhaseDefinitionsFromDefault(data.default_phases);
}

function toProjectPhaseRows(phaseDefinitions: TemplatePhaseDefinition[]) {
  const usedKeys = new Map<string, number>();

  return phaseDefinitions.map((phase, index) => {
    const baseKey = phaseKeyFromName(phase.phaseKey || phase.name, index);
    const seenCount = usedKeys.get(baseKey) ?? 0;
    usedKeys.set(baseKey, seenCount + 1);

    return {
      name: phase.name,
      phase_key: seenCount ? `${baseKey}_${seenCount + 1}` : baseKey,
      allows_documents: phase.allowsDocuments,
      position: index + 1,
      status: index === 0 ? "active" : "not_started"
    };
  });
}

function getResponsibilityRowsFromFormData(formData: FormData) {
  const titles = formData.getAll("responsibilityTitle").map(String);
  const owners = formData.getAll("responsibilityOwner").map(String);
  const notes = formData.getAll("responsibilityNotes").map(String);

  return titles
    .map((title, index) => ({
      title: title.trim(),
      owner: owners[index],
      notes: notes[index]?.trim() || null,
      position: index + 1
    }))
    .filter((row) => row.title)
    .map((row) => {
      const owner = responsibilityOwnerSchema.safeParse(row.owner);

      if (!owner.success) {
        throw new ActionError("Check the responsibility owners before saving.");
      }

      return { ...row, owner: owner.data };
    });
}

export async function createDraftProject(formData: FormData): Promise<ActionResult> {
  let createdProjectId: string | null = null;

  const result = await runAction(async () => {
    const data = parseForm(
      draftProjectSchema,
      {
        projectName: formData.get("projectName"),
        clientName: formData.get("clientName"),
        clientEmail: formData.get("clientEmail"),
        templateId: formData.get("templateId"),
        summary: formData.get("summary"),
        serviceType: formData.get("serviceType"),
        startsOn: formData.get("startsOn"),
        endsOn: formData.get("endsOn")
      },
      "Check the project name, client name and client email."
    );

    const { supabase, user, profile } = await getTeamContext();
    const limitState = await getProjectCreationLimitState(supabase, profile.organization_id);

    if (!limitState.canCreateProject) {
      throw new ActionError(limitState.limitError ?? "Your plan's project limit has been reached.");
    }

    const responsibilityRows = formData.get("includeResponsibilities") === "1" ? getResponsibilityRowsFromFormData(formData) : [];
    const phaseRows = toProjectPhaseRows(await getDefaultPhaseDefinitionsForTemplate(supabase, data.templateId || undefined));

    const { data: client, error: clientError } = await supabase
      .from("clients")
      .insert({
        organization_id: profile.organization_id,
        name: data.clientName,
        primary_contact_email: data.clientEmail,
        status: "lead"
      })
      .select("id")
      .single();

    check(clientError);

    const { data: project, error: projectError } = await supabase
      .from("projects")
      .insert({
        organization_id: profile.organization_id,
        client_id: client.id,
        template_id: data.templateId || null,
        name: data.projectName,
        summary: data.summary || null,
        service_type: data.serviceType || null,
        starts_on: data.startsOn || null,
        ends_on: data.endsOn || null,
        status: "draft",
        pre_activation_status: "draft",
        activation_state: "internal_draft",
        current_phase_key: phaseRows[0]?.phase_key ?? "onboarding",
        created_by: user.id
      })
      .select("id")
      .single();

    check(projectError);
    createdProjectId = project.id;

    const { error: phasesError } = await supabase
      .from("project_phases")
      .insert(phaseRows.map((phase) => ({ ...phase, project_id: project.id })));

    check(phasesError);

    if (responsibilityRows.length) {
      const { error: responsibilityError } = await supabase.from("responsibility_items").insert(
        responsibilityRows.map((row) => ({
          project_id: project.id,
          title: row.title,
          owner: row.owner,
          notes: row.notes,
          position: row.position
        }))
      );

      check(responsibilityError);
    }

    revalidatePath("/admin/projects");
    revalidatePath("/admin/clients");
    return "Draft project created.";
  });

  if (createdProjectId) {
    // The project exists even if a later step (phases, responsibilities) failed, so open it either way.
    const status = result?.ok ? "created=1" : `error=${encodeURIComponent(result?.message ?? "Some project details didn't save.")}`;
    redirect(`/admin/projects/${createdProjectId}?${status}`);
  }

  return result;
}

export async function updateDealStatus(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const projectId = parseForm(uuidSchema, formData.get("projectId"));
    const status = parseForm(z.enum(["draft", "proposal_sent", "proposal_approved"]), formData.get("status"));
    const { supabase, project } = await getProjectContext(projectId);

    if (
      project.activation_state === "payment_confirmed" ||
      project.activation_state === "activated" ||
      ["payment_confirmed", "active", "paused", "complete", "archived"].includes(project.status)
    ) {
      throw new ActionError("Payment is already confirmed, so the proposal status can no longer change.");
    }

    const { error } = await supabase
      .from("projects")
      .update({
        pre_activation_status: status,
        activation_state: status === "proposal_approved" ? "proposal_approved" : "internal_draft",
        status: status === "proposal_sent" ? "proposal_sent" : "draft",
        proposal_approved_at: status === "proposal_approved" ? new Date().toISOString() : null
      })
      .eq("id", projectId);

    check(error);
    revalidateProject(projectId, { portalList: true });

    return status === "proposal_approved" ? "Proposal marked as approved." : status === "proposal_sent" ? "Proposal marked as sent." : "Moved back to draft.";
  });
}

export async function confirmPayment(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const projectId = parseForm(uuidSchema, formData.get("projectId"));
    const { supabase, project } = await getProjectContext(projectId);

    if (isProjectPaused(project) || isProjectArchived(project)) {
      throw new ActionError("Resume or restore the project before changing payment.");
    }

    if (project.activation_state === "activated" || project.status === "active") {
      throw new ActionError("This project is already active.");
    }

    if (project.activation_state === "payment_confirmed" || project.status === "payment_confirmed") {
      return "Payment is already confirmed.";
    }

    if (project.pre_activation_status !== "proposal_approved" && project.activation_state !== "proposal_approved") {
      throw new ActionError("Mark the proposal as approved before confirming payment.");
    }

    const { error } = await supabase
      .from("projects")
      .update({
        pre_activation_status: "payment_confirmed",
        status: "payment_confirmed",
        activation_state: "payment_confirmed",
        payment_confirmed_at: new Date().toISOString()
      })
      .eq("id", projectId);

    check(error);
    revalidateProject(projectId, { portalList: true });
    return "Payment confirmed.";
  });
}

export async function activateProject(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const projectId = parseForm(uuidSchema, formData.get("projectId"));
    const { supabase, profile, project } = await getProjectContext(projectId);

    if (isProjectPaused(project) || isProjectArchived(project)) {
      throw new ActionError("Resume or restore the project before activating the portal.");
    }

    if (project.activation_state === "activated" || project.status === "active") {
      return "The client portal is already active.";
    }

    if (project.activation_state !== "payment_confirmed" || project.status !== "payment_confirmed") {
      throw new ActionError("Confirm payment before activating the client portal.");
    }

    const { data: firstPhase } = await supabase
      .from("project_phases")
      .select("phase_key")
      .eq("project_id", projectId)
      .order("position", { ascending: true })
      .limit(1)
      .maybeSingle();

    const { error } = await supabase
      .from("projects")
      .update({
        status: "active",
        activation_state: "activated",
        archive_reason: null,
        activated_at: new Date().toISOString(),
        current_phase_key: firstPhase?.phase_key ?? "onboarding"
      })
      .eq("id", projectId);

    check(error);

    await supabase.from("clients").update({ status: "active" }).eq("id", project.client_id);
    await syncPrimaryClientMembership(supabase, project.client_id);
    await recordNotificationEvent(supabase, {
      organizationId: profile.organization_id,
      projectId,
      clientId: project.client_id,
      eventType: "client_portal_activated",
      payload: { source: "team_activation" }
    });

    revalidateProject(projectId, { portalList: true });
    revalidatePath("/admin/clients");
    return "Client portal activated.";
  });
}

export async function pauseProject(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const projectId = parseForm(uuidSchema, formData.get("projectId"));
    const { supabase, project } = await getProjectContext(projectId);

    if (!isProjectOperating(project)) {
      throw new ActionError("Only active projects can be paused.");
    }

    const { error } = await supabase.from("projects").update({ status: "paused", archive_reason: null }).eq("id", projectId);

    check(error);
    revalidateProject(projectId, { portalList: true });
    return "Project paused.";
  });
}

export async function resumeProject(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const projectId = parseForm(uuidSchema, formData.get("projectId"));
    const { supabase, project } = await getProjectContext(projectId);

    if (!isProjectPaused(project)) {
      throw new ActionError("Only paused projects can be resumed.");
    }

    const { error } = await supabase.from("projects").update({ status: "active", archive_reason: null }).eq("id", projectId);

    check(error);
    revalidateProject(projectId, { portalList: true });
    return "Project resumed.";
  });
}

export async function archiveProject(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const data = parseForm(
      archiveProjectSchema,
      { projectId: formData.get("projectId"), archiveReason: formData.get("archiveReason") },
      "Choose an archive reason."
    );
    const { supabase } = await getProjectContext(data.projectId);
    const { error } = await supabase
      .from("projects")
      .update({ status: "archived", archive_reason: data.archiveReason })
      .eq("id", data.projectId);

    check(error);
    revalidateProject(data.projectId, { portalList: true });
    return data.archiveReason === "completed" ? "Project completed and archived." : "Project archived.";
  });
}

export async function restoreProject(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const projectId = parseForm(uuidSchema, formData.get("projectId"));
    const { supabase, project } = await getProjectContext(projectId);

    if (!isProjectArchived(project)) {
      throw new ActionError("Only archived projects can be restored.");
    }

    const { error } = await supabase
      .from("projects")
      .update({ status: project.activation_state === "activated" ? "active" : "draft", archive_reason: null })
      .eq("id", projectId);

    check(error);
    revalidateProject(projectId, { portalList: true });
    return "Project restored.";
  });
}

export async function deleteDraftProject(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const projectId = parseForm(uuidSchema, formData.get("projectId"));
    const { supabase, project } = await getProjectContext(projectId);

    if (project.activation_state !== "internal_draft" || !["draft", "proposal_sent"].includes(project.status)) {
      throw new ActionError("Only drafts that were never activated can be deleted. Archive active work instead.");
    }

    const { error } = await supabase.from("projects").delete().eq("id", projectId);

    check(error);

    const { count } = await supabase
      .from("projects")
      .select("id", { count: "exact", head: true })
      .eq("client_id", project.client_id);

    if ((count ?? 0) === 0) {
      await supabase.from("clients").delete().eq("id", project.client_id);
    }

    revalidatePath("/admin/projects");
    revalidatePath("/admin/clients");
    revalidatePath("/admin");
    return "Draft project deleted.";
  });
}

export async function syncClientPortalAccess(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const projectId = parseForm(uuidSchema, formData.get("projectId"));
    const { supabase, project } = await getProjectContext(projectId);

    if (project.activation_state !== "activated" && project.status !== "active") {
      throw new ActionError("Activate the project before syncing client portal access.");
    }

    await syncPrimaryClientMembership(supabase, project.client_id);
    revalidateProject(projectId);
    return "Client portal access synced.";
  });
}
