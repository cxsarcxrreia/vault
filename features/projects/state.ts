import type { ArchiveReason, Project, ProjectStatus } from "@/types/domain";

export type MainProjectState = "Draft" | "Active" | "Paused" | "Archived";

export function getMainProjectState(project: Pick<Project, "status" | "activationState">): MainProjectState {
  if (project.status === "archived") {
    return "Archived";
  }

  if (project.status === "paused") {
    return "Paused";
  }

  if (project.status === "active" || project.activationState === "activated") {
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
 * One lifecycle for the whole project.
 *
 * The database still tracks three overlapping fields (status, pre_activation_status and
 * activation_state). This derives a single stage from them so the UI can show one stepper
 * and one "next step" instead of three separate controls.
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

export function getProjectLifecycle(project: Pick<Project, "status" | "activationState" | "preActivationStatus" | "archiveReason">) {
  let stage: LifecycleStage;

  if (project.status === "complete" || (project.status === "archived" && project.archiveReason === "completed")) {
    stage = "complete";
  } else if (project.activationState === "activated" || project.status === "active" || project.status === "paused") {
    stage = "active";
  } else if (project.activationState === "payment_confirmed" || project.status === "payment_confirmed") {
    stage = "payment_confirmed";
  } else if (project.activationState === "proposal_approved" || project.preActivationStatus === "proposal_approved") {
    stage = "proposal_approved";
  } else if (project.status === "proposal_sent" || project.preActivationStatus === "proposal_sent") {
    stage = "proposal_sent";
  } else {
    stage = "draft";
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
