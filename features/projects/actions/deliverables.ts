"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { ActionError, type ActionResult } from "@/lib/actions/result";
import type { DeliverableStatus } from "@/types/domain";
import {
  check,
  getProjectContext,
  getSupabaseOrRedirect,
  parseForm,
  recordNotificationEvent,
  revalidateProject,
  runAction,
  uuidSchema
} from "./context";

const PRE_REVIEW_STATUSES: DeliverableStatus[] = ["planned", "in_progress", "editing"];

const deliverableStatusSchema = z.enum([
  "planned",
  "in_progress",
  "editing",
  "ready_for_review",
  "revision_requested",
  "approved",
  "delivered"
]);

const approvalSourceSchema = z.enum(["whatsapp", "email", "call", "admin_override"]);

const deliverableRefSchema = z.object({
  deliverableId: uuidSchema,
  projectId: uuidSchema
});

const deliverableSchema = z.object({
  projectId: uuidSchema,
  title: z.string().trim().min(2).max(160),
  deliverableType: z.string().trim().min(2).max(80),
  expectedDeliveryDate: z.string().optional(),
  // "status" is the starting status when no review link is attached yet.
  status: z.enum(["planned", "in_progress", "editing"]).default("planned"),
  revisionLimit: z.coerce.number().int().min(0).max(20).default(2),
  externalUrl: z.string().url().optional().or(z.literal("")),
  internalNotes: z.string().max(1000).optional()
});

const STATUS_LABELS: Record<DeliverableStatus, string> = {
  planned: "Not started",
  in_progress: "In production",
  editing: "Editing",
  ready_for_review: "Ready for review",
  revision_requested: "Revision requested",
  approved: "Approved",
  delivered: "Delivered"
};

function readRef(formData: FormData) {
  return parseForm(
    deliverableRefSchema,
    { deliverableId: formData.get("deliverableId"), projectId: formData.get("projectId") },
    "That deliverable couldn't be found."
  );
}

async function loadDeliverable(supabase: any, deliverableId: string, projectId: string, columns: string) {
  const { data, error } = await supabase.from("deliverables").select(columns).eq("id", deliverableId).eq("project_id", projectId).single();

  if (error || !data) {
    throw new ActionError("That deliverable couldn't be found. It may have been deleted.");
  }

  return data;
}

export async function createDeliverable(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const data = parseForm(
      deliverableSchema,
      {
        projectId: formData.get("projectId"),
        title: formData.get("title"),
        deliverableType: formData.get("deliverableType"),
        expectedDeliveryDate: formData.get("expectedDeliveryDate") || undefined,
        status: formData.get("status") || formData.get("deliveryState") || "planned",
        revisionLimit: formData.get("revisionLimit") || undefined,
        externalUrl: formData.get("externalUrl") || "",
        internalNotes: formData.get("internalNotes") || undefined
      },
      "Check the deliverable title, type and link (links must start with https://)."
    );
    const { supabase, profile, project } = await getProjectContext(data.projectId, { editable: true });

    const { data: deliverable, error } = await supabase
      .from("deliverables")
      .insert({
        project_id: data.projectId,
        title: data.title,
        deliverable_type: data.deliverableType,
        expected_delivery_date: data.expectedDeliveryDate || null,
        revision_limit: data.revisionLimit,
        revisions_remaining: data.revisionLimit,
        external_url: data.externalUrl || null,
        internal_notes: data.internalNotes || null,
        status: data.externalUrl ? "ready_for_review" : data.status
      })
      .select("id")
      .single();

    check(error);

    if (data.externalUrl) {
      await recordNotificationEvent(supabase, {
        organizationId: profile.organization_id,
        projectId: data.projectId,
        clientId: project.client_id,
        deliverableId: deliverable?.id,
        eventType: "deliverable_ready_for_review",
        payload: { title: data.title }
      });
    }

    revalidateProject(data.projectId);
    return data.externalUrl ? `"${data.title}" created and sent for review.` : `"${data.title}" created.`;
  });
}

export async function deleteDeliverable(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { deliverableId, projectId } = readRef(formData);
    const { supabase } = await getProjectContext(projectId, { editable: true });
    const { error } = await supabase.from("deliverables").delete().eq("id", deliverableId).eq("project_id", projectId);

    check(error);
    revalidateProject(projectId);
    return "Deliverable deleted.";
  });
}

export async function updateDeliverableLink(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { deliverableId, projectId } = readRef(formData);
    const externalUrl = parseForm(
      z.string().url().optional().or(z.literal("")),
      formData.get("externalUrl") ?? "",
      "Enter a valid link that starts with https://."
    );
    const { supabase, profile, project } = await getProjectContext(projectId, { editable: true });
    const deliverable = await loadDeliverable(supabase, deliverableId, projectId, "title,status,external_url");
    const shouldMoveToReview = Boolean(externalUrl) && PRE_REVIEW_STATUSES.includes(deliverable.status);

    const { error } = await supabase
      .from("deliverables")
      .update({
        external_url: externalUrl || null,
        ...(shouldMoveToReview ? { status: "ready_for_review" } : {})
      })
      .eq("id", deliverableId)
      .eq("project_id", projectId);

    check(error);

    if (shouldMoveToReview) {
      await recordNotificationEvent(supabase, {
        organizationId: profile.organization_id,
        projectId,
        clientId: project.client_id,
        deliverableId,
        eventType: "deliverable_ready_for_review",
        payload: { title: deliverable.title }
      });
    }

    revalidateProject(projectId);

    if (!externalUrl) {
      return "Link removed.";
    }

    return shouldMoveToReview ? "Link saved and sent to the client for review." : "Link saved.";
  });
}

export async function updateDeliverableExpectedDeliveryDate(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { deliverableId, projectId } = readRef(formData);
    const expectedDeliveryDate = (formData.get("expectedDeliveryDate") as string | null) || null;
    const changedForRevision = formData.get("changedForRevision") === "1";
    const { supabase, profile, project } = await getProjectContext(projectId, { editable: true });
    const deliverable = await loadDeliverable(supabase, deliverableId, projectId, "title");

    const { error } = await supabase
      .from("deliverables")
      .update({
        expected_delivery_date: expectedDeliveryDate,
        expected_delivery_date_changed_for_revision: changedForRevision
      })
      .eq("id", deliverableId)
      .eq("project_id", projectId);

    check(error);

    await recordNotificationEvent(supabase, {
      organizationId: profile.organization_id,
      projectId,
      clientId: project.client_id,
      deliverableId,
      eventType: "due_date_changed",
      payload: {
        title: deliverable.title,
        expected_delivery_date: expectedDeliveryDate,
        changed_for_revision: changedForRevision
      }
    });

    revalidateProject(projectId);
    return expectedDeliveryDate ? "Delivery date updated." : "Delivery date cleared.";
  });
}

/** Kept for compatibility: early statuses are now set through updateDeliverableStatus. */
export async function updateDeliverableDeliveryState(formData: FormData): Promise<ActionResult> {
  const next = new FormData();
  next.set("deliverableId", String(formData.get("deliverableId") ?? ""));
  next.set("projectId", String(formData.get("projectId") ?? ""));
  next.set("status", String(formData.get("deliveryState") ?? ""));
  return updateDeliverableStatus(next);
}

export async function updateDeliverableStatus(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { deliverableId, projectId } = readRef(formData);
    const status = parseForm(deliverableStatusSchema, formData.get("status"), "Choose a valid status.");
    const { supabase, profile, project } = await getProjectContext(projectId, { editable: true });
    const deliverable = await loadDeliverable(supabase, deliverableId, projectId, "title,status");

    const approvalFields =
      status === "approved"
        ? { approved_at: new Date().toISOString(), approved_by: profile.id, approval_source: "admin_override" }
        : status === "delivered"
          ? {}
          : { approved_at: null, approved_by: null, approval_source: null };

    const { error } = await supabase
      .from("deliverables")
      .update({ status, ...approvalFields })
      .eq("id", deliverableId)
      .eq("project_id", projectId);

    check(error);

    if (status === "ready_for_review" && deliverable.status !== "ready_for_review") {
      await recordNotificationEvent(supabase, {
        organizationId: profile.organization_id,
        projectId,
        clientId: project.client_id,
        deliverableId,
        eventType: "deliverable_ready_for_review",
        payload: { title: deliverable.title, source: "status_menu" }
      });
    }

    revalidateProject(projectId);
    return `Marked "${STATUS_LABELS[status]}".`;
  });
}

export async function logManualRevision(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { deliverableId, projectId } = readRef(formData);
    const source = parseForm(approvalSourceSchema, formData.get("source"), "Choose where the revision request came from.");
    const body = ((formData.get("body") as string | null) ?? "").trim().slice(0, 2000);
    const { supabase, profile, project } = await getProjectContext(projectId, { editable: true });
    const deliverable = await loadDeliverable(supabase, deliverableId, projectId, "status,revisions_remaining");

    if (deliverable.status !== "ready_for_review") {
      throw new ActionError("Revisions can only be logged while the deliverable is ready for review.");
    }

    if (deliverable.revisions_remaining <= 0) {
      throw new ActionError("No revisions remain for this deliverable.");
    }

    const { error } = await supabase
      .from("deliverables")
      .update({ status: "revision_requested", revisions_remaining: deliverable.revisions_remaining - 1 })
      .eq("id", deliverableId);

    check(error);

    const sourceLabel = source.replaceAll("_", " ");
    await supabase.from("deliverable_comments").insert({
      deliverable_id: deliverableId,
      profile_id: profile.id,
      author_name: "Team",
      visibility: "client",
      comment_type: "revision_request",
      body: body ? `Manual revision via ${sourceLabel}: ${body}` : `Manual revision requested via ${sourceLabel}.`
    });

    await recordNotificationEvent(supabase, {
      organizationId: profile.organization_id,
      projectId,
      clientId: project.client_id,
      deliverableId,
      eventType: "revision_requested_by_client",
      payload: { source, manual: true, revisions_remaining: deliverable.revisions_remaining - 1 }
    });

    revalidateProject(projectId);
    return "Revision logged.";
  });
}

async function getClientSession(projectId: string) {
  const supabase = await getSupabaseOrRedirect();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=/portal/project/${projectId}`);
  }

  return supabase;
}

export async function approveDeliverable(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { deliverableId, projectId } = readRef(formData);
    const supabase = await getClientSession(projectId);
    const { error } = await supabase.rpc("approve_deliverable_as_client", { target_deliverable_id: deliverableId });

    check(error);
    revalidateProject(projectId);
    return "Approved. Thank you!";
  });
}

export async function requestDeliverableRevision(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { deliverableId, projectId } = readRef(formData);
    const body = parseForm(z.string().trim().min(2).max(2000), formData.get("body"), "Describe what should change (at least 2 characters).");
    const supabase = await getClientSession(projectId);
    const { error } = await supabase.rpc("request_deliverable_revision", {
      target_deliverable_id: deliverableId,
      comment_body: body
    });

    check(error);
    revalidateProject(projectId);
    return "Revision requested. The team has been notified.";
  });
}

export async function resubmitDeliverable(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { deliverableId, projectId } = readRef(formData);
    const { supabase, profile, project } = await getProjectContext(projectId, { editable: true });
    const deliverable = await loadDeliverable(supabase, deliverableId, projectId, "status");

    if (deliverable.status !== "revision_requested") {
      throw new ActionError("Only deliverables with a pending revision request can be resubmitted.");
    }

    const { error } = await supabase.from("deliverables").update({ status: "ready_for_review" }).eq("id", deliverableId);

    check(error);

    await supabase.from("deliverable_comments").insert({
      deliverable_id: deliverableId,
      profile_id: profile.id,
      author_name: "Team",
      visibility: "client",
      comment_type: "comment",
      body: "Revision resubmitted for client review."
    });

    await recordNotificationEvent(supabase, {
      organizationId: profile.organization_id,
      projectId,
      clientId: project.client_id,
      deliverableId,
      eventType: "deliverable_ready_for_review",
      payload: { source: "revision_resubmitted" }
    });

    revalidateProject(projectId);
    return "Resubmitted for client review.";
  });
}

export async function approveDeliverableOnBehalf(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { deliverableId, projectId } = readRef(formData);
    const source = parseForm(approvalSourceSchema, formData.get("approvalSource"), "Choose how the client approved.");
    const notes = ((formData.get("notes") as string | null) ?? "").trim().slice(0, 1000);
    const { supabase, profile } = await getProjectContext(projectId, { editable: true });

    const { error } = await supabase
      .from("deliverables")
      .update({
        status: "approved",
        approved_at: new Date().toISOString(),
        approved_by: profile.id,
        approval_source: source
      })
      .eq("id", deliverableId)
      .eq("project_id", projectId);

    check(error);

    await supabase.from("deliverable_approvals").insert({
      deliverable_id: deliverableId,
      approved_by: profile.id,
      approval_source: source,
      notes: notes || "Approved on behalf of client."
    });

    revalidateProject(projectId);
    return "Marked as approved on the client's behalf.";
  });
}

export async function undoDeliverableApproval(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { deliverableId, projectId } = readRef(formData);
    const { supabase, profile } = await getProjectContext(projectId, { editable: true });
    const deliverable = await loadDeliverable(supabase, deliverableId, projectId, "status");

    if (deliverable.status !== "approved") {
      throw new ActionError("Only approved deliverables can have their approval undone.");
    }

    const { error } = await supabase
      .from("deliverables")
      .update({ status: "ready_for_review", approved_at: null, approved_by: null, approval_source: null })
      .eq("id", deliverableId);

    check(error);

    await supabase.from("deliverable_comments").insert({
      deliverable_id: deliverableId,
      profile_id: profile.id,
      author_name: "Team",
      visibility: "team",
      comment_type: "comment",
      body: "Approval undone. Deliverable returned to ready for review."
    });

    revalidateProject(projectId);
    return "Approval undone.";
  });
}
