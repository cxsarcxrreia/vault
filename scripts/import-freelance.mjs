#!/usr/bin/env node
/**
 * Import a Painel Freelance backup into one VAULT organization.
 *
 *   node scripts/import-freelance.mjs --backup painel.json --sorting state.json --org paladar [--apply]
 *
 * --backup   the Painel Freelance export ({ tx, settings, projects })
 * --sorting  the Client Sorter result ({ clients: [{id, name, kind}], assign: { txId: clientId } })
 * --org      organization slug to import into (default: paladar)
 * --apply    write to the database. Without it the script only prints what it would do.
 *
 * Re-running is safe: entries are matched by their original id (work_entries.external_ref),
 * clients and projects by name within the organization.
 * Clients marked "personal" in the sorter are not created; their entries are imported without a client.
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, arg, index, all) => {
    if (arg.startsWith("--")) pairs.push([arg.slice(2), all[index + 1] && !all[index + 1].startsWith("--") ? all[index + 1] : true]);
    return pairs;
  }, [])
);

if (!args.backup || !args.sorting) {
  console.error("Usage: node scripts/import-freelance.mjs --backup <painel.json> --sorting <state.json> [--org paladar] [--apply]");
  process.exit(1);
}

const APPLY = args.apply === true;
const ORG_SLUG = typeof args.org === "string" ? args.org : "paladar";
const backup = JSON.parse(fs.readFileSync(args.backup, "utf8"));
const sorting = JSON.parse(fs.readFileSync(args.sorting, "utf8"));
const AREAS = new Set(["fotovideo", "limpeza", "arquitrafego", "casa", "outros", "software"]);
const STANDARD_PHASES = [
  ["Onboarding", "onboarding", true],
  ["Proposal and Scope", "proposal_scope", true],
  ["Creative Direction", "creative_direction", true],
  ["Production", "production", true],
  ["Deliverables", "deliverables", true],
  ["Project Complete", "project_complete", false]
];

function loadEnv(file) {
  const full = path.join(process.cwd(), file);
  if (!fs.existsSync(full)) return {};
  return Object.fromEntries(
    fs
      .readFileSync(full, "utf8")
      .split(/\r?\n/)
      .filter((line) => line.trim() && !line.trim().startsWith("#") && line.includes("="))
      .map((line) => [line.slice(0, line.indexOf("=")).trim(), line.slice(line.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")])
  );
}

const env = { ...loadEnv(".env.local"), ...process.env };
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const check = (label, { error, data }) => {
  if (error) throw new Error(`${label}: ${error.message}`);
  return data;
};
const norm = (value) => value.normalize("NFKD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();

const tx = backup.tx ?? [];
const today = new Date().toISOString().slice(0, 10);
const yearAgo = new Date(Date.now() - 365 * 86_400_000).toISOString().slice(0, 10);

const org = check("organization", await supabase.from("organizations").select("id,name").eq("slug", ORG_SLUG).maybeSingle());
if (!org) throw new Error(`No organization with slug "${ORG_SLUG}".`);
console.log(`Organization: ${org.name} (${org.id})${APPLY ? "" : "  [dry run, nothing will be written]"}`);

// ---------- clients ----------
const sortedClients = (sorting.clients ?? []).filter((client) => client.kind !== "personal");
const personalIds = new Set((sorting.clients ?? []).filter((client) => client.kind === "personal").map((client) => client.id));
const existingClients = check("clients", await supabase.from("clients").select("id,name").eq("organization_id", org.id));
const clientIdBySortId = new Map();
const plan = { clientsNew: [], clientsReused: [], projectsNew: [], projectsReused: [], entries: 0, personal: 0, unassigned: 0 };

for (const client of sortedClients) {
  const entries = tx.filter((entry) => sorting.assign?.[entry.id] === client.id);
  if (!entries.length) continue;
  const match = existingClients.find((existing) => norm(existing.name) === norm(client.name));
  if (match) {
    clientIdBySortId.set(client.id, match.id);
    plan.clientsReused.push(client.name);
    continue;
  }
  const last = entries.map((entry) => entry.date).sort().at(-1);
  const status = last >= yearAgo ? "active" : "archived";
  plan.clientsNew.push(`${client.name} (${entries.length} entries, ${status})`);
  if (APPLY) {
    const row = check(`client ${client.name}`, await supabase.from("clients").insert({ organization_id: org.id, name: client.name, primary_contact_email: null, status }).select("id").single());
    clientIdBySortId.set(client.id, row.id);
  } else {
    clientIdBySortId.set(client.id, `new:${client.id}`);
  }
}

// ---------- projects ----------
const STATUS = {
  "Em curso": { status: "active", activated: true },
  Proposta: { status: "proposal_sent", activated: false },
  "Concluído": { status: "archived", archive_reason: "completed", activated: true },
  Cancelado: { status: "archived", archive_reason: "cancelled", activated: false }
};
const existingProjects = check("projects", await supabase.from("projects").select("id,name").eq("organization_id", org.id));
const projectIdByOld = new Map();

for (const project of backup.projects ?? []) {
  const linked = tx.filter((entry) => entry.projectId === project.id);
  // The project's client is where most of its entries were sorted.
  const votes = new Map();
  for (const entry of linked) {
    const sortId = sorting.assign?.[entry.id];
    if (sortId && !personalIds.has(sortId)) votes.set(sortId, (votes.get(sortId) ?? 0) + 1);
  }
  const sortClientId = [...votes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  let clientId = sortClientId ? clientIdBySortId.get(sortClientId) : null;
  const match = existingProjects.find((existing) => norm(existing.name) === norm(project.name));

  if (match) {
    projectIdByOld.set(project.id, match.id);
    plan.projectsReused.push(project.name);
    if (APPLY && project.budget) {
      check(`budget ${project.name}`, await supabase.from("projects").update({ budget: project.budget }).eq("id", match.id));
    }
    continue;
  }

  if (!clientId) {
    // A project needs a client; fall back to the name recorded on the project.
    const name = project.client?.trim() || project.name;
    const existing = existingClients.find((item) => norm(item.name) === norm(name));
    if (existing) clientId = existing.id;
    else if (APPLY) clientId = check(`client ${name}`, await supabase.from("clients").insert({ organization_id: org.id, name, primary_contact_email: null, status: "active" }).select("id").single()).id;
    else clientId = `new:${name}`;
  }

  const dates = linked.map((entry) => entry.date).sort();
  const created = project.created?.slice(0, 10) ?? dates[0] ?? today;
  const startsOn = [created, dates[0] ?? created].sort()[0];
  const endsOn = dates.at(-1) ?? null;
  const mapped = STATUS[project.status] ?? STATUS["Em curso"];
  plan.projectsNew.push(`${project.name} · ${mapped.status} · budget ${project.budget || "–"} · ${startsOn} → ${endsOn ?? "?"}`);

  if (!APPLY) {
    projectIdByOld.set(project.id, `new:${project.id}`);
    continue;
  }

  const row = check(
    `project ${project.name}`,
    await supabase
      .from("projects")
      .insert({
        organization_id: org.id,
        client_id: clientId,
        name: project.name,
        summary: project.notes || null,
        service_type: project.area === "software" ? "Software" : project.area === "fotovideo" ? "Foto & Vídeo" : null,
        status: mapped.status,
        archive_reason: mapped.archive_reason ?? null,
        activated_at: mapped.activated ? `${startsOn}T09:00:00Z` : null,
        starts_on: startsOn,
        ends_on: endsOn,
        budget: project.budget || null,
        current_phase_key: "production"
      })
      .select("id")
      .single()
  );
  projectIdByOld.set(project.id, row.id);

  check(
    `phases ${project.name}`,
    await supabase.from("project_phases").insert(
      STANDARD_PHASES.map(([name, phaseKey, allowsDocuments], index) => ({
        project_id: row.id,
        name,
        phase_key: phaseKey,
        allows_documents: allowsDocuments,
        position: index + 1,
        // Imported work is already underway: early phases done, production in progress.
        status: index < 3 ? "complete" : index === 3 ? "active" : "not_started"
      }))
    )
  );
}

// ---------- entries ----------
const rows = [];
for (const entry of tx) {
  const sortId = sorting.assign?.[entry.id];
  if (!sortId) plan.unassigned += 1;
  else if (personalIds.has(sortId)) plan.personal += 1;
  const clientId = sortId && !personalIds.has(sortId) ? clientIdBySortId.get(sortId) ?? null : null;
  rows.push({
    organization_id: org.id,
    external_ref: `painel:${entry.id}`,
    entry_date: entry.date,
    description: String(entry.description).slice(0, 300),
    area: AREAS.has(entry.area) ? entry.area : "outros",
    amount: Number(entry.amount),
    paid: entry.paid !== false,
    client_id: clientId,
    project_id: entry.projectId ? projectIdByOld.get(entry.projectId) ?? null : null
  });
}
plan.entries = rows.length;

if (APPLY) {
  for (let index = 0; index < rows.length; index += 200) {
    check("entries", await supabase.from("work_entries").upsert(rows.slice(index, index + 200), { onConflict: "organization_id,external_ref" }));
  }

  const settings = backup.settings ?? {};
  check(
    "goals",
    await supabase
      .from("organizations")
      .update({
        revenue_goals: {
          scope: "fotovideo",
          monthlyDefault: Number(settings.monthlyDefault) || 0,
          annualDefault: Number(settings.annualDefault) || 0,
          monthlyOverrides: settings.monthlyOverrides ?? {},
          annualOverrides: settings.annualOverrides ?? {}
        }
      })
      .eq("id", org.id)
  );
}

const total = rows.reduce((sum, row) => sum + row.amount, 0);
console.log(`\nClients to create (${plan.clientsNew.length}):\n  ${plan.clientsNew.join("\n  ") || "none"}`);
if (plan.clientsReused.length) console.log(`Clients already there (${plan.clientsReused.length}): ${plan.clientsReused.join(", ")}`);
console.log(`\nProjects to create (${plan.projectsNew.length}):\n  ${plan.projectsNew.join("\n  ") || "none"}`);
if (plan.projectsReused.length) console.log(`Projects already there (budget updated): ${plan.projectsReused.join(", ")}`);
console.log(`\nEntries: ${plan.entries} (€${total.toLocaleString("pt-PT")}) · ${plan.personal} personal (no client) · ${plan.unassigned} unsorted (no client)`);
console.log(`Goals: Foto & Vídeo, €${backup.settings?.monthlyDefault ?? 0}/month, €${backup.settings?.annualDefault ?? 0}/year`);
console.log(APPLY ? "\nImport complete." : "\nDry run only. Re-run with --apply to write.");
