import type { RevenueGoals, WorkEntry } from "@/types/domain";

/** Sample income used only when Supabase isn't configured (demo mode). Clearly fictional. */
export const demoWorkEntries: WorkEntry[] = [
  ["e1", "2026-01-12", "Brand shoot (sample)", "fotovideo", 650, true, "client-sample", "Northline Studio", null, null],
  ["e2", "2026-02-03", "Website maintenance (sample)", "software", 300, true, null, null, null, null],
  ["e3", "2026-03-18", "Event aftermovie (sample)", "fotovideo", 900, true, "client-sample", "Northline Studio", null, null],
  ["e4", "2026-04-22", "Launch reels (sample)", "fotovideo", 1200, true, "client-sample", "Northline Studio", "project-sample", "Spring Launch Content"],
  ["e5", "2026-05-06", "Cleaning (sample)", "limpeza", 40, true, null, null, null, null],
  ["e6", "2026-05-14", "Photo selects (sample)", "fotovideo", 450, false, "client-sample", "Northline Studio", "project-sample", "Spring Launch Content"],
  ["e7", "2026-06-02", "Poster design (sample)", "outros", 120, true, null, null, null, null],
  ["e8", "2026-09-10", "Festival coverage (sample)", "fotovideo", 1500, true, null, null, null, null],
  ["e9", "2026-11-04", "Podcast episode (sample)", "fotovideo", 300, false, null, null, null, null],
  ["e10", "2027-01-15", "Podcast episode 2 (sample)", "fotovideo", 300, false, null, null, null, null]
].map(([id, date, description, area, amount, paid, clientId, clientName, projectId, projectName]) => ({
  id,
  date,
  description,
  area,
  amount,
  paid,
  clientId,
  clientName,
  projectId,
  projectName
})) as WorkEntry[];

export const demoGoals: RevenueGoals = { scope: "fotovideo", monthlyDefault: 1500, annualDefault: 18000, monthlyOverrides: {}, annualOverrides: {} };
