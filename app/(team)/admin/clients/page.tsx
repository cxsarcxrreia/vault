import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { AppWorkspace, WorkspaceHeader } from "@/components/layout/app-workspace";
import { SetupRequired } from "@/components/shared/setup-required";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { getClients } from "@/features/projects/queries";

export default async function ClientsPage() {
  const result = await getClients();

  return (
    <AppWorkspace>
      <WorkspaceHeader label="Team" title="Clients" meta="Everyone you work with, their projects and portal access." />
      <div className="space-y-4">
        {result.setupRequired ? <SetupRequired message={result.error} /> : null}
        {result.data.length ? (
          <ul className="divide-y divide-neutral-100 rounded-2xl border border-neutral-200 bg-white">
            {result.data.map((client) => (
              <li key={client.id} className="relative flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-neutral-50">
                <Link href={`/admin/clients/${client.id}`} className="min-w-0 flex-1 after:absolute after:inset-0 after:content-['']">
                  <p className="truncate text-sm font-medium text-neutral-900">{client.name}</p>
                  <p className="truncate text-xs text-neutral-500">{client.primaryContactEmail ?? "No email yet"}</p>
                </Link>
                <div className="relative z-10 flex shrink-0 items-center gap-3">
                  {client.activeProjectId ? (
                    <ButtonLink href={`/portal/project/${client.activeProjectId}`} variant="ghost" className="h-8 px-3 text-xs">
                      Preview portal
                    </ButtonLink>
                  ) : null}
                  <Badge tone={client.status === "active" ? "active" : "neutral"}>{client.status}</Badge>
                  <ChevronRight className="size-4 text-neutral-300" aria-hidden="true" />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-2xl border border-dashed border-neutral-200 px-4 py-8 text-center">
            <p className="text-sm text-neutral-600">No clients yet.</p>
            <p className="mt-1 text-xs text-neutral-500">Clients are added when you create a draft project.</p>
            <ButtonLink href="/admin/projects?new=1" variant="outline" className="mt-4 h-9 text-[13px]">
              Create a draft project
            </ButtonLink>
          </div>
        )}
      </div>
    </AppWorkspace>
  );
}
