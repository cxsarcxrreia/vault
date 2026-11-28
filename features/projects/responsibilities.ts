import type { ResponsibilityOwner, ResponsibilityPreset } from "@/types/domain";

export const RESPONSIBILITY_OWNERS: Array<{
  value: ResponsibilityOwner;
  label: string;
  description: string;
}> = [
  { value: "agency", label: "Agency", description: "Handled by the agency team." },
  { value: "client", label: "Client", description: "Owned by the client." },
  { value: "shared", label: "Shared", description: "Needs input from both the agency and the client." },
  { value: "external", label: "External", description: "Handled by a contractor, partner, or outside collaborator." }
];

/** Display order for grouped views: who does the work, from the client's point of view. */
export const RESPONSIBILITY_OWNER_ORDER: ResponsibilityOwner[] = ["agency", "client", "shared", "external"];

/** Starter rows used when a project has no template (or the template defines nothing). */
export const RESPONSIBILITY_STARTER_ROWS: Array<ResponsibilityPreset & { notes: string }> = [
  { title: "Content planning", owner: "shared", notes: "Agree on goals, references, and priorities." },
  { title: "Creative direction", owner: "agency", notes: "Define the creative approach and production direction." },
  { title: "Assets and access", owner: "client", notes: "Provide brand files, account access, or source materials." },
  { title: "Production", owner: "agency", notes: "Coordinate production work and deliverable preparation." }
];

/**
 * Built-in suggestions for the three standard templates, keyed by template slug.
 * Each suggestion carries a sensible default owner that pre-fills the add form.
 * Presets saved on the template in the database always come first and win on duplicates.
 */
const STANDARD_TEMPLATE_PRESETS: Record<string, ResponsibilityPreset[]> = {
  "one-time-content-production": [
    { title: "Creative direction", owner: "agency" },
    { title: "Shooting content", owner: "agency" },
    { title: "Video editing", owner: "agency" },
    { title: "Photo editing", owner: "agency" },
    { title: "Publishing", owner: "client" },
    { title: "Ad management", owner: "agency" }
  ],
  "monthly-content-retainer": [
    { title: "Content planning", owner: "shared" },
    { title: "Monthly shooting", owner: "agency" },
    { title: "Editing batch", owner: "agency" },
    { title: "Scheduling", owner: "client" },
    { title: "Publishing", owner: "client" },
    { title: "Community management", owner: "agency" },
    { title: "Reporting", owner: "agency" },
    { title: "Ad management", owner: "agency" }
  ],
  "branding-graphic-design": [
    { title: "Brand strategy", owner: "shared" },
    { title: "Creative direction", owner: "agency" },
    { title: "Logo design", owner: "agency" },
    { title: "Brand guidelines", owner: "agency" },
    { title: "Graphic design", owner: "agency" },
    { title: "Template design", owner: "agency" },
    { title: "Asset handoff", owner: "agency" }
  ]
};

const OWNER_VALUES = new Set<ResponsibilityOwner>(["agency", "client", "external", "shared"]);

export function hasStandardResponsibilityPresets(slug?: string | null) {
  return Boolean(slug && STANDARD_TEMPLATE_PRESETS[slug]);
}

export function getResponsibilityOwnerLabel(owner: ResponsibilityOwner) {
  return RESPONSIBILITY_OWNERS.find((item) => item.value === owner)?.label ?? owner;
}

/** Reads the `responsibility_presets` JSON column defensively. */
export function parseResponsibilityPresets(value: unknown): ResponsibilityPreset[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item) => {
    if (!item || typeof item !== "object") {
      return [];
    }

    const { title, owner } = item as { title?: unknown; owner?: unknown };

    if (typeof title !== "string" || !title.trim()) {
      return [];
    }

    return [{ title: title.trim(), owner: OWNER_VALUES.has(owner as ResponsibilityOwner) ? (owner as ResponsibilityOwner) : "agency" }];
  });
}

function dedupeByTitle(items: ResponsibilityPreset[]) {
  const seen = new Set<string>();

  return items.filter((item) => {
    const key = item.title.toLowerCase();

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

/**
 * The single place that decides which responsibility suggestions a project or template offers.
 * Order: presets stored on the template, then built-in suggestions for standard templates.
 * Custom templates without presets get every built-in suggestion.
 */
export function resolveResponsibilityPresets(template?: { slug?: string | null; presets?: ResponsibilityPreset[] | null }) {
  const stored = template?.presets ?? [];
  const builtIn = template?.slug ? STANDARD_TEMPLATE_PRESETS[template.slug] : undefined;

  if (builtIn) {
    return dedupeByTitle([...stored, ...builtIn]);
  }

  if (stored.length) {
    return dedupeByTitle(stored);
  }

  return dedupeByTitle(Object.values(STANDARD_TEMPLATE_PRESETS).flat()).sort((a, b) => a.title.localeCompare(b.title));
}

/** Starter rows for a new project's responsibility matrix, based on its template. */
export function getStarterResponsibilityRows(template?: { slug?: string | null; presets?: ResponsibilityPreset[] | null }) {
  const isKnownTemplate = Boolean(template?.presets?.length || hasStandardResponsibilityPresets(template?.slug));

  if (!isKnownTemplate) {
    return RESPONSIBILITY_STARTER_ROWS.map((row) => ({ ...row }));
  }

  return resolveResponsibilityPresets(template).map((preset) => ({ ...preset, notes: "" }));
}
