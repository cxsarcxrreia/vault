import type { Deliverable, Project } from "@/types/domain";

export type ProjectHealthTone = "neutral" | "active" | "warning" | "danger";
export type ProjectHealth = {
  label: "Healthy" | "Needs attention" | "At risk" | "Not started";
  tone: ProjectHealthTone;
  /** Plain-language reasons behind the label, most important first. */
  reasons: string[];
};

const completedDeliverableStatuses = new Set<Deliverable["status"]>(["approved", "delivered"]);
const dayInMs = 24 * 60 * 60 * 1000;

function parseDate(value: string | null) {
  if (!value) {
    return null;
  }

  const [year, month, day] = value.split("-").map(Number);

  if (!year || !month || !day) {
    return null;
  }

  return new Date(year, month - 1, day);
}

function today() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function daysUntil(value: string | null) {
  const date = parseDate(value);
  return date ? Math.ceil((date.getTime() - today().getTime()) / dayInMs) : null;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function getTimelineProgress(project: Project) {
  const startsOn = parseDate(project.startsOn);
  const endsOn = parseDate(project.endsOn);

  if (!startsOn || !endsOn || endsOn <= startsOn) {
    return null;
  }

  return clamp((today().getTime() - startsOn.getTime()) / (endsOn.getTime() - startsOn.getTime()), 0, 1);
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/**
 * Team-only signal for how a project is tracking. It is never shown to clients.
 * Projects without deliverables are "Not started" rather than unhealthy.
 */
export function getProjectHealth(project: Project): ProjectHealth {
  const total = project.deliverables.length;

  if (!total) {
    return {
      label: "Not started",
      tone: "neutral",
      reasons: ["No deliverables yet. Add the first one to start tracking progress."]
    };
  }

  const pending = project.deliverables.filter((deliverable) => !completedDeliverableStatuses.has(deliverable.status));
  const completedRatio = (total - pending.length) / total;
  const timelineProgress = getTimelineProgress(project);
  const projectDaysLeft = daysUntil(project.endsOn);
  const overdue = pending.filter((deliverable) => {
    const days = daysUntil(deliverable.expectedDeliveryDate);
    return days !== null && days < 0;
  }).length;
  const dueSoon = pending.filter((deliverable) => {
    const days = daysUntil(deliverable.expectedDeliveryDate);
    return days !== null && days >= 0 && days <= 3;
  }).length;
  const revisionsWaiting = project.deliverables.filter((deliverable) => deliverable.status === "revision_requested").length;

  const reasons: string[] = [];
  let score = 100;

  if (projectDaysLeft !== null && projectDaysLeft < 0 && pending.length) {
    score -= 30;
    reasons.push(`Project end date passed with ${plural(pending.length, "deliverable")} still open.`);
  }

  if (overdue) {
    score -= Math.min(overdue * 25, 45);
    reasons.push(`${plural(overdue, "deliverable")} overdue.`);
  }

  if (timelineProgress !== null) {
    const gap = timelineProgress - completedRatio;

    if (gap > 0.5) {
      score -= 35;
    } else if (gap > 0.25) {
      score -= 20;
    } else if (gap > 0.1) {
      score -= 10;
    }

    if (gap > 0.1) {
      reasons.push(`${Math.round(timelineProgress * 100)}% of the time used, ${Math.round(completedRatio * 100)}% of deliverables approved.`);
    }
  } else if (!project.endsOn) {
    score -= 10;
    reasons.push("No end date set.");
  }

  if (dueSoon) {
    score -= Math.min(dueSoon * 8, 20);
    reasons.push(`${plural(dueSoon, "deliverable")} due in the next 3 days.`);
  }

  if (revisionsWaiting) {
    reasons.push(`${plural(revisionsWaiting, "revision request")} waiting on the team.`);
  }

  if (score >= 75) {
    return { label: "Healthy", tone: "active", reasons: reasons.length ? reasons : ["On track."] };
  }

  if (score >= 45) {
    return { label: "Needs attention", tone: "warning", reasons };
  }

  return { label: "At risk", tone: "danger", reasons };
}

export const HEALTH_TONE_CLASSES: Record<ProjectHealthTone, string> = {
  neutral: "border-neutral-200 bg-neutral-50 text-neutral-600",
  active: "border-emerald-200 bg-emerald-50 text-emerald-700",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  danger: "border-red-200 bg-red-50 text-red-700"
};
