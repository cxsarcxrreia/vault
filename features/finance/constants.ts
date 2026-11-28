import type { WorkArea } from "@/types/domain";

/**
 * Work areas from the Painel Freelance, in stacking order.
 * Colors are the validated categorical palette (colorblind-safe in this order);
 * each keeps the hue family the panel used (orange for Foto & Vídeo, teal-green for Limpeza, ...).
 */
export const WORK_AREAS: Array<{ key: WorkArea; label: string; color: string }> = [
  { key: "fotovideo", label: "Foto & Vídeo", color: "#eb6834" },
  { key: "limpeza", label: "Limpeza AL's", color: "#1baf7a" },
  { key: "arquitrafego", label: "Arquitráfego", color: "#2a78d6" },
  { key: "casa", label: "Trabalhos em casa", color: "#e87ba4" },
  { key: "outros", label: "Outros", color: "#eda100" },
  { key: "software", label: "Software", color: "#6250d6" }
];

export const WORK_AREA_KEYS = WORK_AREAS.map((area) => area.key) as [WorkArea, ...WorkArea[]];

export function getArea(key: string) {
  return WORK_AREAS.find((area) => area.key === key) ?? WORK_AREAS.find((area) => area.key === "outros")!;
}

/** The area the goals and focus metrics track (the panel's FOCUS). */
export const FOCUS_AREA: WorkArea = "fotovideo";
