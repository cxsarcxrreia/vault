"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { check, getTeamContext, parseForm, runAction } from "@/features/projects/actions/context";
import { ActionError, type ActionResult } from "@/lib/actions/result";
import { WORK_AREA_KEYS } from "./constants";

const optionalUuid = z
  .string()
  .uuid()
  .or(z.literal(""))
  .optional()
  .transform((value) => value || null);

const entrySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: z.string().trim().min(1).max(300),
  area: z.enum(WORK_AREA_KEYS),
  amount: z.coerce.number().positive().max(10_000_000),
  paid: z.boolean(),
  clientId: optionalUuid,
  projectId: optionalUuid
});

function readEntry(formData: FormData) {
  return {
    date: formData.get("date"),
    description: formData.get("description"),
    area: formData.get("area") || "outros",
    amount: formData.get("amount"),
    paid: formData.get("paid") === "1" || formData.get("paid") === "on",
    clientId: formData.get("clientId") ?? "",
    projectId: formData.get("projectId") ?? ""
  };
}

function revalidateFinance(projectId?: string | null, clientId?: string | null) {
  revalidatePath("/admin/insights");
  revalidatePath("/admin/entries");
  revalidatePath("/admin");

  if (projectId) {
    revalidatePath(`/admin/projects/${projectId}`);
  }

  if (clientId) {
    revalidatePath(`/admin/clients/${clientId}`);
  }
}

/** A project's client is used when an entry is linked to a project without a client. */
async function resolveClient(supabase: any, organizationId: string, clientId: string | null, projectId: string | null, newClientName?: string) {
  if (newClientName) {
    const { data, error } = await supabase
      .from("clients")
      .insert({ organization_id: organizationId, name: newClientName, primary_contact_email: null, status: "active" })
      .select("id")
      .single();
    check(error);
    return data.id as string;
  }

  if (clientId || !projectId) {
    return clientId;
  }

  const { data } = await supabase.from("projects").select("client_id").eq("id", projectId).maybeSingle();
  return (data?.client_id as string | undefined) ?? null;
}

export async function createWorkEntry(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const data = parseForm(entrySchema, readEntry(formData), "Check the date, description and amount (it must be above 0).");
    const newClientName = String(formData.get("newClientName") ?? "").trim().slice(0, 120);
    const { supabase, profile } = await getTeamContext();
    const clientId = await resolveClient(supabase, profile.organization_id, data.clientId, data.projectId, newClientName || undefined);

    const { error } = await supabase.from("work_entries").insert({
      organization_id: profile.organization_id,
      entry_date: data.date,
      description: data.description,
      area: data.area,
      amount: data.amount,
      paid: data.paid,
      client_id: clientId,
      project_id: data.projectId,
      created_by: profile.id
    });

    check(error);
    revalidateFinance(data.projectId, clientId);
    return `"${data.description}" added.`;
  });
}

export async function updateWorkEntry(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const id = parseForm(z.string().uuid(), formData.get("entryId"), "That entry couldn't be found.");
    const data = parseForm(entrySchema, readEntry(formData), "Check the date, description and amount (it must be above 0).");
    const { supabase, profile } = await getTeamContext();
    const clientId = await resolveClient(supabase, profile.organization_id, data.clientId, data.projectId);

    const { error, count } = await supabase
      .from("work_entries")
      .update(
        {
          entry_date: data.date,
          description: data.description,
          area: data.area,
          amount: data.amount,
          paid: data.paid,
          client_id: clientId,
          project_id: data.projectId
        },
        { count: "exact" }
      )
      .eq("id", id)
      .eq("organization_id", profile.organization_id);

    check(error);

    if (!count) {
      throw new ActionError("That entry couldn't be found. It may have been deleted.");
    }

    revalidateFinance(data.projectId, clientId);
    return "Entry saved.";
  });
}

const bulkSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(500),
  op: z.enum(["paid", "unpaid", "client", "project", "delete"]),
  value: optionalUuid
});

/** One action for the list's selection bar: mark paid/unpaid, set client or project, or delete. */
export async function bulkUpdateWorkEntries(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const data = parseForm(
      bulkSchema,
      { ids: formData.getAll("ids").map(String), op: formData.get("op"), value: formData.get("value") ?? "" },
      "Select at least one entry."
    );
    const { supabase, profile } = await getTeamContext();
    const scoped = (query: any) => query.in("id", data.ids).eq("organization_id", profile.organization_id);
    const label = `${data.ids.length} ${data.ids.length === 1 ? "entry" : "entries"}`;

    if (data.op === "delete") {
      check((await scoped(supabase.from("work_entries").delete())).error);
      revalidateFinance();
      return `${label} deleted.`;
    }

    let patch: Record<string, unknown>;

    if (data.op === "paid" || data.op === "unpaid") {
      patch = { paid: data.op === "paid" };
    } else if (data.op === "client") {
      patch = { client_id: data.value };
    } else {
      patch = { project_id: data.value };

      if (data.value) {
        const { data: project } = await supabase.from("projects").select("client_id").eq("id", data.value).maybeSingle();

        if (project?.client_id) {
          patch.client_id = project.client_id;
        }
      }
    }

    check((await scoped(supabase.from("work_entries").update(patch))).error);
    revalidateFinance(data.op === "project" ? data.value : null, data.op === "client" ? data.value : null);

    const verb =
      data.op === "paid" ? "marked paid" : data.op === "unpaid" ? "marked unpaid" : data.op === "client" ? (data.value ? "moved to the client" : "unlinked from their client") : data.value ? "linked to the project" : "unlinked from their project";
    return `${label} ${verb}.`;
  });
}

const goalsSchema = z.object({
  scope: z.enum(["all", ...WORK_AREA_KEYS]),
  monthlyDefault: z.coerce.number().min(0).max(100_000_000),
  annualDefault: z.coerce.number().min(0).max(1_000_000_000)
});

export async function updateRevenueGoals(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const data = parseForm(
      goalsSchema,
      { scope: formData.get("scope"), monthlyDefault: formData.get("monthlyDefault") || 0, annualDefault: formData.get("annualDefault") || 0 },
      "Goals must be numbers of 0 or more."
    );
    const overrides = (prefix: string, pattern: RegExp) =>
      Object.fromEntries(
        formData
          .getAll(prefix)
          .map(String)
          .flatMap((pair) => {
            const [key, raw] = pair.split("=");
            const value = Number(raw);
            return pattern.test(key) && Number.isFinite(value) && value >= 0 ? [[key, value]] : [];
          })
      );
    const { supabase, profile } = await getTeamContext();
    const { error } = await supabase
      .from("organizations")
      .update({
        revenue_goals: {
          ...data,
          monthlyOverrides: overrides("monthlyOverride", /^\d{4}-\d{2}$/),
          annualOverrides: overrides("annualOverride", /^\d{4}$/)
        }
      })
      .eq("id", profile.organization_id);

    check(error);
    revalidatePath("/admin/insights");
    return "Goals saved.";
  });
}
