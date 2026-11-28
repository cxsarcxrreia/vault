"use client";

import { useState, type ReactNode } from "react";
import {
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  ExternalLink,
  Link2,
  MessageSquare,
  MessageSquareWarning,
  MoreHorizontal,
  RotateCcw,
  Send,
  TriangleAlert
} from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { ConfirmSubmitButton } from "@/components/shared/confirm-submit-button";
import { Button } from "@/components/ui/button";
import { MenuItem, PopoverMenu } from "@/components/ui/popover-menu";
import {
  approveDeliverable,
  approveDeliverableOnBehalf,
  deleteDeliverable,
  logManualRevision,
  requestDeliverableRevision,
  resubmitDeliverable,
  undoDeliverableApproval,
  updateDeliverableExpectedDeliveryDate,
  updateDeliverableLink,
  updateDeliverableStatus
} from "@/features/projects/actions/deliverables";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/format";
import type { Deliverable, DeliverableComment, DeliverableStatus } from "@/types/domain";
import { DELIVERABLE_STATUS_LABEL, DELIVERABLE_STATUS_STYLE, DONE_STATUSES, PRE_REVIEW_STATUSES } from "./deliverable-status";

type Mode = "admin" | "client" | "readonly";
type Panel = "link" | "date" | "approve" | "revision" | "request" | null;

const fieldClass = "h-9 w-full min-w-0 rounded-lg border border-neutral-200 bg-white px-3 text-sm outline-none focus:border-neutral-400";

function StatusChip({ status, label }: { status: DeliverableStatus; label?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium", DELIVERABLE_STATUS_STYLE[status].chip)}>
      <span className={cn("size-1.5 rounded-full", DELIVERABLE_STATUS_STYLE[status].dot)} aria-hidden="true" />
      {label ?? DELIVERABLE_STATUS_LABEL[status]}
    </span>
  );
}

function Hidden({ projectId, deliverableId }: { projectId: string; deliverableId: string }) {
  return (
    <>
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="deliverableId" value={deliverableId} />
    </>
  );
}

/** Admin status menu: free movement between work-in-progress states, plus "send for review" once a link exists. */
function AdminStatusMenu({ deliverable, projectId }: { deliverable: Deliverable; projectId: string }) {
  const isPreReview = PRE_REVIEW_STATUSES.includes(deliverable.status);

  if (!isPreReview) {
    return <StatusChip status={deliverable.status} />;
  }

  const options: DeliverableStatus[] = [...PRE_REVIEW_STATUSES.filter((status) => status !== deliverable.status)];

  if (deliverable.externalUrl) {
    options.push("ready_for_review");
  }

  return (
    <PopoverMenu
      label="Change status"
      trigger={
        <span className="inline-flex items-center gap-1">
          <StatusChip status={deliverable.status} />
          <ChevronDown className="size-3 text-neutral-400 transition-transform group-open:rotate-180" aria-hidden="true" />
        </span>
      }
    >
      <ActionForm action={updateDeliverableStatus}>
        <Hidden projectId={projectId} deliverableId={deliverable.id} />
        {options.map((status) => (
          <MenuItem key={status} type="submit" name="status" value={status} className="justify-between">
            {status === "ready_for_review" ? "Send for client review" : DELIVERABLE_STATUS_LABEL[status]}
            <span className={cn("size-2 rounded-full", DELIVERABLE_STATUS_STYLE[status].dot)} aria-hidden="true" />
          </MenuItem>
        ))}
      </ActionForm>
    </PopoverMenu>
  );
}

function daysFromToday(value: string | null) {
  if (!value) {
    return null;
  }

  const [year, month, day] = value.split("-").map(Number);
  const target = new Date(year, month - 1, day);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

function ActivityItem({ comment }: { comment: DeliverableComment }) {
  const isRevision = comment.type === "revision_request";
  const Icon = isRevision ? MessageSquareWarning : MessageSquare;

  return (
    <li className="flex gap-2.5">
      <span
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full",
          isRevision ? "bg-orange-50 text-orange-600" : "bg-neutral-100 text-neutral-500"
        )}
      >
        <Icon className="size-3" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-[13px] leading-5 text-neutral-800">{comment.body}</p>
        <p className="text-[11px] text-neutral-400">
          {comment.authorName ?? "Client"} · {formatDate(comment.createdAt)}
        </p>
      </div>
    </li>
  );
}

function ActivityHistory({ comments, defaultExpanded }: { comments: DeliverableComment[]; defaultExpanded: boolean }) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (!comments.length) {
    return null;
  }

  const newestFirst = [...comments].reverse();
  const visible = expanded ? newestFirst : newestFirst.slice(0, 2);

  return (
    <div className="space-y-2 border-t border-neutral-100 pt-3">
      <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">Activity</p>
      <ul className="space-y-2.5">
        {visible.map((comment) => (
          <ActivityItem key={comment.id} comment={comment} />
        ))}
      </ul>
      {comments.length > 2 ? (
        <button type="button" onClick={() => setExpanded((value) => !value)} className="text-xs font-medium text-neutral-500 hover:text-neutral-900">
          {expanded ? "Show less" : `Show all ${comments.length}`}
        </button>
      ) : null}
    </div>
  );
}

function InlinePanel({ title, onCancel, children }: { title: string; onCancel: () => void; children: ReactNode }) {
  return (
    <div
      className="space-y-2 rounded-xl border border-neutral-200 bg-neutral-50/60 p-3"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          onCancel();
        }
      }}
    >
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-neutral-700">{title}</p>
        <button type="button" onClick={onCancel} className="text-xs text-neutral-400 hover:text-neutral-800">
          Cancel
        </button>
      </div>
      {children}
    </div>
  );
}

export function DeliverableCard({
  deliverable,
  projectId,
  mode = "readonly",
  commentsDefaultOpen = false
}: {
  deliverable: Deliverable;
  projectId?: string;
  mode?: Mode;
  commentsDefaultOpen?: boolean;
}) {
  const [panel, setPanel] = useState<Panel>(null);
  const closePanel = () => setPanel(null);
  const isAdmin = mode === "admin" && Boolean(projectId);
  const isClient = mode === "client" && Boolean(projectId);
  const { status } = deliverable;
  const isDone = DONE_STATUSES.has(status);
  const daysLeft = daysFromToday(deliverable.expectedDeliveryDate);
  const isOverdue = !isDone && daysLeft !== null && daysLeft < 0;
  const isDueSoon = !isDone && daysLeft !== null && daysLeft >= 0 && daysLeft <= 3;
  const canLogRevision = status === "ready_for_review" && deliverable.revisionsRemaining > 0;
  const latestRevision = [...(deliverable.comments ?? [])].reverse().find((comment) => comment.type === "revision_request");
  const chipLabel = isClient && status === "ready_for_review" ? "Awaiting your review" : undefined;

  return (
    <article className={cn("flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-4", isDone && "bg-neutral-50/40")}>
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">{deliverable.type}</p>
          <h3 className="mt-1 text-[15px] font-semibold leading-5 text-neutral-900">{deliverable.title}</h3>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {isAdmin ? <AdminStatusMenu deliverable={deliverable} projectId={projectId!} /> : <StatusChip status={status} label={chipLabel} />}
          {isAdmin ? (
            <PopoverMenu
              label="More actions"
              triggerClassName="size-7 justify-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-800"
              trigger={<MoreHorizontal className="size-4" aria-hidden="true" />}
            >
              <MenuItem onClick={() => setPanel("link")}>
                <Link2 className="size-3.5" aria-hidden="true" />
                {deliverable.externalUrl ? "Change review link" : "Add review link"}
              </MenuItem>
              <MenuItem onClick={() => setPanel("date")}>
                <CalendarDays className="size-3.5" aria-hidden="true" />
                Change delivery date
              </MenuItem>
              {!isDone ? (
                <MenuItem onClick={() => setPanel("approve")}>
                  <Check className="size-3.5" aria-hidden="true" />
                  Client approved elsewhere…
                </MenuItem>
              ) : null}
              {canLogRevision ? (
                <MenuItem onClick={() => setPanel("revision")}>
                  <MessageSquareWarning className="size-3.5" aria-hidden="true" />
                  Log a revision request…
                </MenuItem>
              ) : null}
              {status === "approved" ? (
                <ActionForm action={undoDeliverableApproval}>
                  <Hidden projectId={projectId!} deliverableId={deliverable.id} />
                  <MenuItem type="submit">
                    <RotateCcw className="size-3.5" aria-hidden="true" />
                    Undo approval
                  </MenuItem>
                </ActionForm>
              ) : null}
              <div className="my-1 border-t border-neutral-100" />
              <ActionForm action={deleteDeliverable}>
                <Hidden projectId={projectId!} deliverableId={deliverable.id} />
                <ConfirmSubmitButton
                  triggerLabel="Delete deliverable"
                  title={`Delete "${deliverable.title}"?`}
                  description="This permanently removes the deliverable and its activity history. This can't be undone."
                  confirmLabel="Delete"
                  triggerVariant="ghost"
                  confirmVariant="danger"
                  className="h-auto w-full justify-start rounded-lg px-3 py-2 text-[13px] font-normal text-red-700 hover:bg-red-50"
                />
              </ActionForm>
            </PopoverMenu>
          ) : null}
        </div>
      </div>

      {/* Facts */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-neutral-500">
        <span className={cn("inline-flex items-center gap-1.5", isOverdue && "font-medium text-red-700", isDueSoon && "text-amber-800")}>
          <CalendarDays className="size-3.5" aria-hidden="true" />
          {deliverable.expectedDeliveryDate ? formatDate(deliverable.expectedDeliveryDate) : "No date yet"}
          {isOverdue ? " · overdue" : isDueSoon ? (daysLeft === 0 ? " · today" : ` · in ${daysLeft}d`) : null}
          {isClient && deliverable.expectedDeliveryDateChangedForRevision ? (
            <span title="This date moved because changes were requested." className="inline-flex text-amber-700">
              <TriangleAlert className="size-3.5" aria-hidden="true" />
              <span className="sr-only">Date changed because a revision was requested</span>
            </span>
          ) : null}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <RotateCcw className="size-3.5" aria-hidden="true" />
          {deliverable.revisionsRemaining} of {deliverable.revisionLimit} revisions left
        </span>
        {deliverable.externalUrl ? (
          <a
            href={deliverable.externalUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 font-medium text-sky-700 hover:text-sky-900 hover:underline"
          >
            <ExternalLink className="size-3.5" aria-hidden="true" />
            Open files
          </a>
        ) : isClient ? (
          <span className="text-neutral-400">Files will appear here when ready</span>
        ) : null}
      </div>

      {isAdmin && deliverable.internalNotes ? (
        <p className="rounded-lg bg-neutral-50 px-3 py-2 text-xs leading-5 text-neutral-600">
          <span className="font-medium text-neutral-700">Internal note · </span>
          {deliverable.internalNotes}
        </p>
      ) : null}

      {status === "revision_requested" && latestRevision ? (
        <div className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-[13px] leading-5 text-orange-900">
          <span className="font-medium">{isClient ? "You asked for: " : "Client asked for: "}</span>
          {latestRevision.body}
        </div>
      ) : null}

      {/* Inline editors */}
      {isAdmin && panel === "link" ? (
        <InlinePanel title="Review link" onCancel={closePanel}>
          <ActionForm action={updateDeliverableLink} onSuccess={closePanel} className="flex gap-2">
            <Hidden projectId={projectId!} deliverableId={deliverable.id} />
            <input
              name="externalUrl"
              type="url"
              autoFocus
              defaultValue={deliverable.externalUrl ?? ""}
              placeholder="https://drive.google.com/…"
              className={fieldClass}
            />
            <SubmitButton className="h-9 shrink-0 px-3 text-[13px]">Save</SubmitButton>
          </ActionForm>
          {PRE_REVIEW_STATUSES.includes(status) ? (
            <p className="text-[11px] text-neutral-500">Saving a link sends the deliverable to the client for review.</p>
          ) : null}
        </InlinePanel>
      ) : null}

      {isAdmin && panel === "date" ? (
        <InlinePanel title="Expected delivery" onCancel={closePanel}>
          <ActionForm action={updateDeliverableExpectedDeliveryDate} onSuccess={closePanel} className="space-y-2">
            <Hidden projectId={projectId!} deliverableId={deliverable.id} />
            <div className="flex gap-2">
              <input name="expectedDeliveryDate" type="date" autoFocus defaultValue={deliverable.expectedDeliveryDate ?? ""} className={fieldClass} />
              <SubmitButton className="h-9 shrink-0 px-3 text-[13px]">Save</SubmitButton>
            </div>
            <label className="flex items-center gap-2 text-xs text-neutral-600">
              <input name="changedForRevision" value="1" type="checkbox" defaultChecked={deliverable.expectedDeliveryDateChangedForRevision} className="size-3.5 rounded" />
              Moved because of a revision request (the client sees a small note)
            </label>
          </ActionForm>
        </InlinePanel>
      ) : null}

      {isAdmin && panel === "approve" ? (
        <InlinePanel title="Record an approval the client gave outside the portal" onCancel={closePanel}>
          <ActionForm action={approveDeliverableOnBehalf} onSuccess={closePanel} className="flex flex-col gap-2 sm:flex-row">
            <Hidden projectId={projectId!} deliverableId={deliverable.id} />
            <select name="approvalSource" defaultValue="whatsapp" className={cn(fieldClass, "sm:w-36")}>
              <option value="whatsapp">WhatsApp</option>
              <option value="email">Email</option>
              <option value="call">Call</option>
              <option value="admin_override">Other / override</option>
            </select>
            <input name="notes" placeholder="Note (optional)" className={fieldClass} />
            <SubmitButton variant="success" className="h-9 shrink-0 px-3 text-[13px]">
              Mark approved
            </SubmitButton>
          </ActionForm>
        </InlinePanel>
      ) : null}

      {isAdmin && panel === "revision" ? (
        <InlinePanel title="Log a revision the client asked for outside the portal" onCancel={closePanel}>
          <ActionForm action={logManualRevision} onSuccess={closePanel} className="flex flex-col gap-2 sm:flex-row">
            <Hidden projectId={projectId!} deliverableId={deliverable.id} />
            <select name="source" defaultValue="whatsapp" className={cn(fieldClass, "sm:w-36")}>
              <option value="whatsapp">WhatsApp</option>
              <option value="email">Email</option>
              <option value="call">Call</option>
              <option value="admin_override">Other</option>
            </select>
            <input name="body" placeholder="What should change?" className={fieldClass} />
            <SubmitButton variant="warning" className="h-9 shrink-0 px-3 text-[13px]">
              Log revision
            </SubmitButton>
          </ActionForm>
        </InlinePanel>
      ) : null}

      {isClient && panel === "request" ? (
        <InlinePanel title="What should change?" onCancel={closePanel}>
          <ActionForm action={requestDeliverableRevision} onSuccess={closePanel} className="space-y-2">
            <Hidden projectId={projectId!} deliverableId={deliverable.id} />
            <textarea
              name="body"
              required
              minLength={2}
              rows={3}
              autoFocus
              placeholder="Be as specific as you can, e.g. timestamps or which images."
              className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm outline-none focus:border-neutral-400"
            />
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] text-neutral-500">
                Uses 1 of your {deliverable.revisionsRemaining} remaining revisions.
              </p>
              <SubmitButton className="h-9 px-3 text-[13px]">Send request</SubmitButton>
            </div>
          </ActionForm>
        </InlinePanel>
      ) : null}

      {/* Next step */}
      {isAdmin && !panel ? <AdminNextStep deliverable={deliverable} projectId={projectId!} onAddLink={() => setPanel("link")} /> : null}

      {isClient && !panel ? (
        <ClientNextStep deliverable={deliverable} projectId={projectId!} onRequestChanges={() => setPanel("request")} />
      ) : null}

      <ActivityHistory comments={deliverable.comments ?? []} defaultExpanded={commentsDefaultOpen} />
    </article>
  );
}

function AdminNextStep({ deliverable, projectId, onAddLink }: { deliverable: Deliverable; projectId: string; onAddLink: () => void }) {
  const { status } = deliverable;

  if (PRE_REVIEW_STATUSES.includes(status)) {
    if (!deliverable.externalUrl) {
      return (
        <Button type="button" variant="outline" className="h-9 w-fit gap-2 px-3 text-[13px]" onClick={onAddLink}>
          <Link2 className="size-4" aria-hidden="true" />
          Add review link
        </Button>
      );
    }

    return (
      <ActionForm action={updateDeliverableStatus}>
        <Hidden projectId={projectId} deliverableId={deliverable.id} />
        <input type="hidden" name="status" value="ready_for_review" />
        <SubmitButton className="h-9 gap-2 px-3 text-[13px]">
          <Send className="size-4" aria-hidden="true" />
          Send for client review
        </SubmitButton>
      </ActionForm>
    );
  }

  if (status === "ready_for_review") {
    return <p className="text-xs text-neutral-500">Waiting for the client to approve or request changes.</p>;
  }

  if (status === "revision_requested") {
    return (
      <ActionForm action={resubmitDeliverable}>
        <Hidden projectId={projectId} deliverableId={deliverable.id} />
        <SubmitButton className="h-9 gap-2 px-3 text-[13px]">
          <Send className="size-4" aria-hidden="true" />
          Resubmit for review
        </SubmitButton>
      </ActionForm>
    );
  }

  if (status === "approved") {
    return (
      <ActionForm action={updateDeliverableStatus}>
        <Hidden projectId={projectId} deliverableId={deliverable.id} />
        <input type="hidden" name="status" value="delivered" />
        <SubmitButton variant="success" className="h-9 gap-2 px-3 text-[13px]">
          <CheckCheck className="size-4" aria-hidden="true" />
          Mark delivered
        </SubmitButton>
      </ActionForm>
    );
  }

  return null;
}

function ClientNextStep({
  deliverable,
  projectId,
  onRequestChanges
}: {
  deliverable: Deliverable;
  projectId: string;
  onRequestChanges: () => void;
}) {
  const { status } = deliverable;

  if (status === "ready_for_review") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <ActionForm action={approveDeliverable}>
          <Hidden projectId={projectId} deliverableId={deliverable.id} />
          <ConfirmSubmitButton
            triggerLabel="Approve"
            title={`Approve "${deliverable.title}"?`}
            description="This tells the team the deliverable is final. You won't be able to request more changes on it."
            confirmLabel="Approve"
            triggerVariant="success"
            confirmVariant="success"
            className="h-9 px-4 text-[13px]"
          />
        </ActionForm>
        <Button
          type="button"
          variant="outline"
          className="h-9 px-3 text-[13px]"
          onClick={onRequestChanges}
          disabled={deliverable.revisionsRemaining <= 0}
          title={deliverable.revisionsRemaining <= 0 ? "No revisions left on this deliverable" : undefined}
        >
          Request changes
        </Button>
        {deliverable.revisionsRemaining <= 0 ? <span className="text-[11px] text-neutral-500">No revisions left. Contact the team for changes.</span> : null}
      </div>
    );
  }

  if (status === "revision_requested") {
    return <p className="text-xs text-neutral-500">The team is working on your changes.</p>;
  }

  if (DONE_STATUSES.has(status)) {
    return (
      <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
        <Check className="size-3.5" aria-hidden="true" />
        {status === "delivered" ? "Delivered" : "Approved"}
      </p>
    );
  }

  return <p className="text-xs text-neutral-500">In progress. You&apos;ll be able to review it here when it&apos;s ready.</p>;
}
