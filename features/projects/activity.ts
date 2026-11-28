import { formatDate } from "@/lib/utils/format";
import { getProjectLifecycle, NEXT_STEP_COPY } from "./state";
import type { Deliverable, Project } from "@/types/domain";

/** Most recent change on a project or any of its deliverables, as an ISO string. */
export function getLastActivityAt(project: Pick<Project, "updatedAt" | "createdAt" | "deliverables">) {
  const stamps = [project.updatedAt, project.createdAt, ...project.deliverables.map((deliverable) => deliverable.updatedAt)].filter(
    (value): value is string => Boolean(value)
  );

  return stamps.sort().at(-1) ?? null;
}

export function sortByRecentActivity<T extends Pick<Project, "updatedAt" | "createdAt" | "deliverables">>(projects: T[]) {
  return [...projects].sort((a, b) => (getLastActivityAt(b) ?? "").localeCompare(getLastActivityAt(a) ?? ""));
}

function isOverdue(deliverable: Deliverable) {
  if (!deliverable.expectedDeliveryDate || deliverable.status === "approved" || deliverable.status === "delivered") {
    return false;
  }

  const [year, month, day] = deliverable.expectedDeliveryDate.split("-").map(Number);
  const due = new Date(year, month - 1, day);
  const now = new Date();

  return due < new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export type InboxItem = {
  key: string;
  kind: "revision" | "overdue" | "next_step" | "waiting_client";
  title: string;
  detail: string;
  projectName: string;
  href: string;
};

/**
 * Builds the team's "what's waiting" list from loaded projects.
 * `needsYou` holds things the team must act on; `waitingOnClient` is for awareness.
 */
export function buildTeamInbox(projects: Project[]) {
  const needsYou: InboxItem[] = [];
  const waitingOnClient: InboxItem[] = [];

  for (const project of projects) {
    if (project.status === "archived") {
      continue;
    }

    const href = `/admin/projects/${project.id}`;
    const lifecycle = getProjectLifecycle(project);

    if (lifecycle.next) {
      needsYou.push({
        key: `${project.id}:next`,
        kind: "next_step",
        title: NEXT_STEP_COPY[lifecycle.next].label,
        detail: NEXT_STEP_COPY[lifecycle.next].hint,
        projectName: project.name,
        href
      });
    }

    if (project.status === "paused") {
      continue;
    }

    for (const deliverable of project.deliverables) {
      if (deliverable.status === "revision_requested") {
        needsYou.push({
          key: `${deliverable.id}:revision`,
          kind: "revision",
          title: deliverable.title,
          detail: "Client asked for changes",
          projectName: project.name,
          href: `${href}#deliverables`
        });
      } else if (isOverdue(deliverable)) {
        needsYou.push({
          key: `${deliverable.id}:overdue`,
          kind: "overdue",
          title: deliverable.title,
          detail: `Overdue since ${formatDate(deliverable.expectedDeliveryDate)}`,
          projectName: project.name,
          href: `${href}#deliverables`
        });
      }

      if (deliverable.status === "ready_for_review") {
        waitingOnClient.push({
          key: `${deliverable.id}:review`,
          kind: "waiting_client",
          title: deliverable.title,
          detail: "Waiting for client review",
          projectName: project.name,
          href: `${href}#deliverables`
        });
      }
    }
  }

  const priority: Record<InboxItem["kind"], number> = { revision: 0, overdue: 1, next_step: 2, waiting_client: 3 };
  needsYou.sort((a, b) => priority[a.kind] - priority[b.kind]);

  return { needsYou, waitingOnClient };
}
