import type { ArchiveReason, Project, ProjectStatus } from "@/types/domain";

export type MainProjectState = "Draft" | "Active" | "Paused" | "Archived";

/** True once the client portal has been activated (stays true through pause and archive). */
export function isProjectActivated(project: Pick<Project, "status" | "activatedAt">) {
  return Boolean(project.activatedAt) || project.status === "active" || project.status === "paused" || project.status === "complete";
}

export function getMainProjectState(project: Pick<Project, "status" | "activatedAt">): MainProjectState {
  if (project.status === "archived") {
    return "Archived";
  }

  if (project.status === "paused") {
    return "Paused";
  }

  if (isProjectActivated(project)) {
    return "Active";
  }

  return "Draft";
}

export function getProjectStateTone(status: ProjectStatus) {
  if (status === "active") {
    return "active";
  }

  if (status === "paused") {
    return "waiting";
  }

  return "neutral";
}

export function formatArchiveReason(reason?: ArchiveReason | null) {
  return reason ? reason.replaceAll("_", " ") : null;
}

/*
 * One lifecycle for the whole project, read straight from `projects.status`:
 *   draft → proposal_sent → proposal_approved → payment_confirmed → active (⇄ paused) → complete / archived
 * The legacy activation_state / pre_activation_status columns are derived in the database
 * (see supabase/migrations/202611280002_project_lifecycle_sync.sql) and not used by the app.
 */

export type LifecycleStage = "draft" | "proposal_sent" | "proposal_approved" | "payment_confirmed" | "active" | "complete";
export type LifecycleHold = "paused" | "archived" | null;
export type LifecycleNextStep = "send_proposal" | "approve_proposal" | "confirm_payment" | "activate" | null;

export const LIFECYCLE_STAGES: Array<{ key: LifecycleStage; label: string; clientLabel: string }> = [
  { key: "draft", label: "Draft", clientLabel: "Draft" },
  { key: "proposal_sent", label: "Proposal sent", clientLabel: "Proposal" },
  { key: "proposal_approved", label: "Approved", clientLabel: "Approved" },
  { key: "payment_confirmed", label: "Paid", clientLabel: "Confirmed" },
  { key: "active", label: "Active", clientLabel: "In progress" },
  { key: "complete", label: "Complete", clientLabel: "Complete" }
];

const NEXT_STEP_BY_STAGE: Record<LifecycleStage, LifecycleNextStep> = {
  draft: "send_proposal",
  proposal_sent: "approve_proposal",
  proposal_approved: "confirm_payment",
  payment_confirmed: "activate",
  active: null,
  complete: null
};

export const NEXT_STEP_COPY: Record<Exclude<LifecycleNextStep, null>, { label: string; hint: string }> = {
  send_proposal: { label: "Mark proposal sent", hint: "Send the proposal outside the app, then mark it here." },
  approve_proposal: { label: "Mark proposal approved", hint: "The client accepted the proposal." },
  confirm_payment: { label: "Confirm payment", hint: "Payment or deposit received outside the app." },
  activate: { label: "Activate client portal", hint: "The client gets access and a magic-link email." }
};

/** Pre-activation statuses the team can move between freely. */
export const PRE_ACTIVATION_STATUSES: ProjectStatus[] = ["draft", "proposal_sent", "proposal_approved", "payment_confirmed"];

export function getProjectLifecycle(project: Pick<Project, "status" | "activatedAt" | "archiveReason">) {
  let stage: LifecycleStage;

  if (project.status === "complete" || (project.status === "archived" && project.archiveReason === "completed")) {
    stage = "complete";
  } else if (isProjectActivated(project)) {
    stage = "active";
  } else if (project.status === "archived") {
    stage = "draft";
  } else {
    stage = project.status as LifecycleStage;
  }

  const hold: LifecycleHold =
    project.status === "paused" ? "paused" : project.status === "archived" && project.archiveReason !== "completed" ? "archived" : null;

  return {
    stage,
    stageIndex: LIFECYCLE_STAGES.findIndex((item) => item.key === stage),
    hold,
    next: hold ? null : NEXT_STEP_BY_STAGE[stage]
  };
}
