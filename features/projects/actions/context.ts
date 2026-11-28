import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { ensureClientMembership } from "@/features/auth/access";
import { ActionError, toFriendlyMessage, type ActionResult } from "@/lib/actions/result";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/*
 * Server-only helpers shared by every project action module.
 * This file has no "use server" directive on purpose: nothing here is callable from the client.
 */

export const uuidSchema = z.string().uuid();
export const responsibilityOwnerSchema = z.enum(["agency", "client", "external", "shared"]);

export type ProjectContextRow = {
  id: string;
  organization_id: string;
  client_id: string;
  status: string;
  activated_at: string | null;
  archive_reason: string | null;
};

/**
 * Runs an action body and converts the outcome into an ActionResult.
 * Next.js redirects/notFound thrown inside the body are re-thrown so they still work.
 */
export async function runAction(task: () => Promise<string>): Promise<ActionResult> {
  try {
    const message = await task();
    return { ok: true, message };
  } catch (error) {
    unstable_rethrow(error);
    return { ok: false, message: toFriendlyMessage(error) };
  }
}

/** Parses form data with a zod schema, throwing a friendly ActionError on failure. */
export function parseForm<T extends z.ZodTypeAny>(schema: T, values: unknown, message = "Please check the form and try again."): z.infer<T> {
  const parsed = schema.safeParse(values);

  if (!parsed.success) {
    throw new ActionError(message);
  }

  return parsed.data;
}

/** Throws the given Supabase error (if any) so runAction can translate it. */
export function check(error: unknown) {
  if (error) {
    throw error;
  }
}

export async function getSupabaseOrRedirect() {
  const supabase = await createSupabaseServerClient();

  if (!supabase) {
    redirect("/login?status=env-missing");
  }

  return supabase as any;
}

export async function getTeamContext() {
  const supabase = await getSupabaseOrRedirect();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/admin");
  }

  const { data: profile, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();

  if (error) {
    throw new ActionError("We couldn't load your profile. Please refresh and try again.");
  }

  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("organization_id,role,status")
    .eq("profile_id", user.id)
    .eq("status", "active")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (membershipError) {
    throw new ActionError("We couldn't load your organization access. Please refresh and try again.");
  }

  if (!profile || profile.user_type !== "team" || !membership?.organization_id) {
    throw new ActionError("Your account needs a team membership before managing projects.");
  }

  return {
    supabase,
    user,
    profile: {
      ...profile,
      organization_id: membership.organization_id as string,
      team_role: membership.role as string
    }
  };
}

/**
 * Loads a project the current team member can manage.
 * Pass `editable` to reject archived projects with a read-only message.
 */
export async function getProjectContext(projectId: string, options: { editable?: boolean } = {}) {
  const { supabase, profile } = await getTeamContext();
  const { data: project, error } = await supabase
    .from("projects")
    .select("id,organization_id,client_id,status,activated_at,archive_reason")
    .eq("id", projectId)
    .maybeSingle();

  if (error || !project || project.organization_id !== profile.organization_id) {
    throw new ActionError("This project couldn't be found or you no longer have access to it.");
  }

  if (options.editable && isProjectArchived(project)) {
    throw new ActionError("This project is archived and read-only. Restore it to make changes.");
  }

  return { supabase, profile, project: project as ProjectContextRow };
}

export function isProjectArchived(project: { status: string }) {
  return project.status === "archived";
}

export function isProjectPaused(project: { status: string }) {
  return project.status === "paused";
}

export function isProjectOperating(project: { status: string }) {
  return project.status === "active";
}

/** True once the client portal was activated, even if the project is now paused or archived. */
export function wasActivated(project: { status: string; activated_at: string | null }) {
  return Boolean(project.activated_at) || ["active", "paused", "complete"].includes(project.status);
}

/** Refreshes the team and client views of a project after a change. */
export function revalidateProject(projectId: string, options: { portalList?: boolean } = {}) {
  revalidatePath(`/admin/projects/${projectId}`);
  revalidatePath(`/portal/project/${projectId}`);
  revalidatePath("/admin");

  if (options.portalList) {
    revalidatePath("/portal");
    revalidatePath("/admin/projects");
  }
}

export async function syncPrimaryClientMembership(supabase: any, clientId: string) {
  const { data: client, error } = await supabase
    .from("clients")
    .select("id,organization_id,primary_contact_email")
    .eq("id", clientId)
    .single();

  check(error);

  if (client?.primary_contact_email) {
    await ensureClientMembership({
      email: client.primary_contact_email,
      clientId: client.id,
      organizationId: client.organization_id,
      role: "client_owner"
    });
  }
}

type NotificationEvent = {
  organizationId: string;
  projectId: string;
  clientId: string;
  deliverableId?: string;
  eventType: string;
  payload: Record<string, unknown>;
};

export async function recordNotificationEvent(supabase: any, event: NotificationEvent) {
  await supabase.from("notification_events").insert({
    organization_id: event.organizationId,
    project_id: event.projectId,
    client_id: event.clientId,
    ...(event.deliverableId ? { deliverable_id: event.deliverableId } : {}),
    event_type: event.eventType,
    payload: event.payload
  });
}
