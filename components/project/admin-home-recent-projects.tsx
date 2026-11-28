import Link from "next/link";
import { HealthBadge } from "@/components/project/health-badge";
import { sortByRecentActivity } from "@/features/projects/activity";
import { getProjectHealth } from "@/features/projects/health";
import type { Project } from "@/types/domain";

/** Open projects with the most recent activity first (project or deliverable changes). */
export function AdminHomeRecentProjects({ projects }: { projects: Project[] }) {
  const visibleProjects = sortByRecentActivity(projects.filter((project) => ["active", "paused"].includes(project.status))).slice(0, 4);

  return (
    <section className="space-y-4">
      <h2 className="text-[15px] font-semibold leading-none text-neutral-900">Recent projects</h2>
      {visibleProjects.length ? (
        <div className="space-y-2.5">
          {visibleProjects.map((project) => (
            <div
              key={project.id}
              className="relative flex min-h-16 items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-white px-4 py-3 transition hover:border-neutral-300 hover:bg-neutral-50"
            >
              <Link href={`/admin/projects/${project.id}`} className="min-w-0 after:absolute after:inset-0 after:content-['']">
                <span className="block truncate text-[13px] font-semibold leading-4 text-neutral-900">{project.name}</span>
                <span className="mt-1 block truncate text-[12px] leading-4 text-neutral-500">
                  {project.clientName}
                  {project.status === "paused" ? " · paused" : ""}
                </span>
              </Link>
              <HealthBadge health={getProjectHealth(project)} className="relative z-10 shrink-0" />
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-neutral-200 bg-white px-4 py-5">
          <p className="text-sm text-neutral-500">No active projects yet. Activate a draft to see it here.</p>
        </div>
      )}
      <Link
        href="/admin/projects"
        className="inline-flex h-9 items-center justify-center rounded-lg border border-neutral-200 bg-white px-4 text-[12px] font-medium text-neutral-800 transition hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-900"
      >
        All projects
      </Link>
    </section>
  );
}
