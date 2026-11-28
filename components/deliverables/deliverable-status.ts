import type { DeliverableStatus } from "@/types/domain";

export const DELIVERABLE_STATUS_LABEL: Record<DeliverableStatus, string> = {
  planned: "Not started",
  in_progress: "In production",
  editing: "Editing",
  ready_for_review: "Awaiting client review",
  revision_requested: "Changes requested",
  approved: "Approved",
  delivered: "Delivered"
};

export const DELIVERABLE_STATUS_STYLE: Record<DeliverableStatus, { chip: string; dot: string }> = {
  planned: { chip: "border-neutral-200 bg-neutral-50 text-neutral-600", dot: "bg-neutral-400" },
  in_progress: { chip: "border-sky-200 bg-sky-50 text-sky-800", dot: "bg-sky-500" },
  editing: { chip: "border-sky-200 bg-sky-50 text-sky-800", dot: "bg-sky-500" },
  ready_for_review: { chip: "border-amber-200 bg-amber-50 text-amber-900", dot: "bg-amber-500" },
  revision_requested: { chip: "border-orange-200 bg-orange-50 text-orange-800", dot: "bg-orange-500" },
  approved: { chip: "border-emerald-200 bg-emerald-50 text-emerald-800", dot: "bg-emerald-500" },
  delivered: { chip: "border-emerald-300 bg-emerald-100 text-emerald-900", dot: "bg-emerald-600" }
};

/** Work-in-progress statuses the team can switch between freely before review. */
export const PRE_REVIEW_STATUSES: DeliverableStatus[] = ["planned", "in_progress", "editing"];

export const DONE_STATUSES = new Set<DeliverableStatus>(["approved", "delivered"]);
