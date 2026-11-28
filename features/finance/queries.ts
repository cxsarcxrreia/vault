import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { RevenueGoals, WorkArea, WorkEntry } from "@/types/domain";
import { WORK_AREA_KEYS } from "./constants";
import { demoGoals, demoWorkEntries } from "./demo-data";

type EntryFilter = { clientId?: string; projectId?: string };

const DEFAULT_GOALS: RevenueGoals = { scope: "all", monthlyDefault: 0, annualDefault: 0, monthlyOverrides: {}, annualOverrides: {} };

async function getClient() {
  if (!hasSupabaseEnv()) {
    return null;
  }

  return (await createSupabaseServerClient()) as any;
}

function firstRelation<T>(value: T | T[] | null | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function mapWorkEntry(row: any): WorkEntry {
  const client = firstRelation(row.clients);
  const project = firstRelation(row.projects);

  return {
    id: row.id,
    date: row.entry_date,
    description: row.description,
    area: (WORK_AREA_KEYS as string[]).includes(row.area) ? (row.area as WorkArea) : "outros",
    amount: Number(row.amount),
    paid: row.paid,
    clientId: row.client_id,
    clientName: client?.name ?? null,
    projectId: row.project_id,
    projectName: project?.name ?? null
  };
}

/** Team-only: every income entry for the organization (RLS scopes it), newest first. */
export async function getWorkEntries(filter: EntryFilter = {}): Promise<{ data: WorkEntry[]; error: string | null; demo: boolean }> {
  const supabase = await getClient();

  if (!supabase) {
    const data = demoWorkEntries.filter(
      (entry) => (!filter.clientId || entry.clientId === filter.clientId) && (!filter.projectId || entry.projectId === filter.projectId)
    );
    return { data, error: null, demo: true };
  }

  let query = supabase
    .from("work_entries")
    .select("id,entry_date,description,area,amount,paid,client_id,project_id,clients(name),projects(name)")
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(5000);

  if (filter.clientId) {
    query = query.eq("client_id", filter.clientId);
  }

  if (filter.projectId) {
    query = query.eq("project_id", filter.projectId);
  }

  const { data, error } = await query;

  if (error) {
    // Before the migration is applied the table doesn't exist; show an empty state instead of crashing.
    return { data: [], error: error.code === "42P01" || error.code === "PGRST205" ? "Income tracking isn't set up in the database yet." : error.message, demo: false };
  }

  return { data: (data ?? []).map(mapWorkEntry), error: null, demo: false };
}

export function parseRevenueGoals(value: unknown): RevenueGoals {
  if (!value || typeof value !== "object") {
    return DEFAULT_GOALS;
  }

  const raw = value as Partial<RevenueGoals>;
  const numberMap = (input: unknown) =>
    Object.fromEntries(
      Object.entries(input && typeof input === "object" ? (input as Record<string, unknown>) : {}).filter(([, amount]) => typeof amount === "number" && amount >= 0)
    ) as Record<string, number>;

  return {
    scope: raw.scope === "all" || (WORK_AREA_KEYS as string[]).includes(raw.scope as string) ? (raw.scope as RevenueGoals["scope"]) : "all",
    monthlyDefault: Number(raw.monthlyDefault) || 0,
    annualDefault: Number(raw.annualDefault) || 0,
    monthlyOverrides: numberMap(raw.monthlyOverrides),
    annualOverrides: numberMap(raw.annualOverrides)
  };
}

export async function getRevenueGoals(): Promise<RevenueGoals> {
  const supabase = await getClient();

  if (!supabase) {
    return demoGoals;
  }

  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return DEFAULT_GOALS;
  }

  const { data: membership } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("profile_id", user.id)
    .eq("status", "active")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!membership?.organization_id) {
    return DEFAULT_GOALS;
  }

  const { data } = await supabase.from("organizations").select("revenue_goals").eq("id", membership.organization_id).maybeSingle();
  return parseRevenueGoals(data?.revenue_goals);
}
