"use server";

import { z } from "zod";
import { ActionError, type ActionResult } from "@/lib/actions/result";
import { check, getProjectContext, parseForm, revalidateProject, runAction, uuidSchema } from "./context";

type PhaseStatus = "not_started" | "active" | "complete";

const phaseActionSchema = z.object({
  projectId: uuidSchema,
  phaseId: uuidSchema
});

const phaseStatusActionSchema = phaseActionSchema.extend({
  status: z.enum(["not_started", "active", "complete"])
});

async function getOrderedProjectPhases(supabase: any, projectId: string) {
  const { data, error } = await supabase
    .from("project_phases")
    .select("id,phase_key,name,position,status")
    .eq("project_id", projectId)
    .order("position", { ascending: true });

  check(error);

  if (!data?.length) {
    throw new ActionError("This project has no timeline phases yet.");
  }

  return data as Array<{ id: string; phase_key: string; name: string; position: number; status: PhaseStatus }>;
}

async function updateProjectCurrentPhase(supabase: any, projectId: string) {
  const { data: activePhases, error: phasesError } = await supabase
    .from("project_phases")
    .select("phase_key")
    .eq("project_id", projectId)
    .eq("status", "active")
    .order("position", { ascending: true })
    .limit(1);

  check(phasesError);

  const { error } = await supabase
    .from("projects")
    .update({ current_phase_key: activePhases?.[0]?.phase_key ?? null })
    .eq("id", projectId);

  check(error);
}

async function setPhaseStatus(supabase: any, projectId: string, phaseId: string, status: PhaseStatus) {
  const { error } = await supabase.from("project_phases").update({ status }).eq("id", phaseId).eq("project_id", projectId);

  check(error);
}

function readPhaseAction(formData: FormData) {
  return parseForm(
    phaseActionSchema,
    { projectId: formData.get("projectId"), phaseId: formData.get("phaseId") },
    "Timeline action is missing project context."
  );
}

export async function startProjectPhase(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { projectId, phaseId } = readPhaseAction(formData);
    const { supabase } = await getProjectContext(projectId, { editable: true });
    const phase = (await getOrderedProjectPhases(supabase, projectId)).find((item) => item.id === phaseId);

    if (!phase) {
      throw new ActionError("That timeline phase couldn't be found.");
    }

    await setPhaseStatus(supabase, projectId, phaseId, "active");
    await updateProjectCurrentPhase(supabase, projectId);
    revalidateProject(projectId, { portalList: true });
    return `${phase.name} started.`;
  });
}

export async function completeProjectPhase(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { projectId, phaseId } = readPhaseAction(formData);
    const { supabase } = await getProjectContext(projectId, { editable: true });
    const phases = await getOrderedProjectPhases(supabase, projectId);
    const phaseIndex = phases.findIndex((phase) => phase.id === phaseId);

    if (phaseIndex === -1) {
      throw new ActionError("That timeline phase couldn't be found.");
    }

    if (phases[phaseIndex].status !== "active") {
      throw new ActionError("Only phases in progress can be completed.");
    }

    await setPhaseStatus(supabase, projectId, phaseId, "complete");

    const otherActivePhases = phases.filter((phase) => phase.id !== phaseId && phase.status === "active");

    if (!otherActivePhases.length) {
      const nextPhase = phases.slice(phaseIndex + 1).find((phase) => phase.status === "not_started");

      if (nextPhase) {
        await setPhaseStatus(supabase, projectId, nextPhase.id, "active");
      }
    }

    await updateProjectCurrentPhase(supabase, projectId);
    revalidateProject(projectId, { portalList: true });
    return `${phases[phaseIndex].name} completed.`;
  });
}

export async function resetProjectPhase(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { projectId, phaseId } = readPhaseAction(formData);
    const { supabase } = await getProjectContext(projectId, { editable: true });
    const phase = (await getOrderedProjectPhases(supabase, projectId)).find((item) => item.id === phaseId);

    if (!phase) {
      throw new ActionError("That timeline phase couldn't be found.");
    }

    if (phase.status === "not_started") {
      throw new ActionError("This phase hasn't started yet.");
    }

    await setPhaseStatus(supabase, projectId, phaseId, "not_started");
    await updateProjectCurrentPhase(supabase, projectId);
    revalidateProject(projectId, { portalList: true });
    return `${phase.name} reset.`;
  });
}

export async function updateProjectPhaseStatus(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { projectId, phaseId, status } = parseForm(
      phaseStatusActionSchema,
      { projectId: formData.get("projectId"), phaseId: formData.get("phaseId"), status: formData.get("status") },
      "Timeline action is missing project context."
    );
    const { supabase } = await getProjectContext(projectId, { editable: true });
    const phase = (await getOrderedProjectPhases(supabase, projectId)).find((item) => item.id === phaseId);

    if (!phase) {
      throw new ActionError("That timeline phase couldn't be found.");
    }

    await setPhaseStatus(supabase, projectId, phaseId, status);
    await updateProjectCurrentPhase(supabase, projectId);
    revalidateProject(projectId, { portalList: true });

    const label = status === "active" ? "in progress" : status === "complete" ? "complete" : "not started";
    return `${phase.name} marked ${label}.`;
  });
}
