import { HEALTH_TONE_CLASSES, type ProjectHealth } from "@/features/projects/health";
import { cn } from "@/lib/utils/cn";

/** Team-only health pill. Hover (or long-press) shows why the project got this label. */
export function HealthBadge({ health, className }: { health: ProjectHealth; className?: string }) {
  return (
    <span className={cn("group/health relative inline-flex", className)}>
      <span
        tabIndex={0}
        className={cn(
          "inline-flex cursor-default items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none outline-none focus-visible:ring-2 focus-visible:ring-neutral-300",
          HEALTH_TONE_CLASSES[health.tone]
        )}
      >
        {health.label}
      </span>
      {health.reasons.length ? (
        <span
          role="tooltip"
          className="pointer-events-none absolute left-0 top-full z-30 mt-2 hidden w-64 rounded-xl border border-neutral-200 bg-white p-3 text-left text-xs font-normal leading-5 text-neutral-700 shadow-lg group-focus-within/health:block group-hover/health:block"
        >
          <span className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-neutral-400">Why</span>
          {health.reasons.map((reason) => (
            <span key={reason} className="block">
              {reason}
            </span>
          ))}
        </span>
      ) : null}
    </span>
  );
}
