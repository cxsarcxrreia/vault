import Link from "next/link";
import { ArrowLeft, ExternalLink, Mail } from "lucide-react";
import { AppWorkspace, WorkspaceHeader } from "@/components/layout/app-workspace";
import { ContentSection } from "@/components/layout/content-section";
import { ProjectsList } from "@/components/project/projects-list";
import { FormMessage } from "@/components/shared/form-message";
import { SetupRequired } from "@/components/shared/setup-required";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { getClientDetail } from "@/features/projects/queries";
import { EntriesTable } from "@/components/finance/entries-table";
import { EntryForm } from "@/components/finance/entry-form";
import { euro, totals } from "@/features/finance/metrics";
import { getEntryOptions } from "@/features/finance/options";
import { getWorkEntries } from "@/features/finance/queries";
import { isProjectActivated } from "@/features/projects/state";

export default async function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [result, entriesResult, options] = await Promise.all([getClientDetail(id), getWorkEntries({ clientId: id }), getEntryOptions()]);
  const client = result.data;

  if (!client) {
    return (
      <AppWorkspace>
        {result.setupRequired ? <SetupRequired message={result.error} /> : null}
        <FormMessage type="error">{result.error ?? "Client not found."}</FormMessage>
      </AppWorkspace>
    );
  }

  const portalProject = client.projects.find((project) => isProjectActivated(project) && project.status !== "archived");
  const income = totals(entriesResult.data);
  const openDeliverables = client.projects
    .filter((project) => project.status !== "archived")
    .flatMap((project) => project.deliverables)
    .filter((deliverable) => !["approved", "delivered"].includes(deliverable.status)).length;

  return (
    <AppWorkspace>
      <Link href="/admin/clients" className="inline-flex items-center gap-1.5 text-[13px] text-neutral-500 hover:text-neutral-900">
        <ArrowLeft className="size-4" aria-hidden="true" />
        All clients
      </Link>
      {result.setupRequired ? <SetupRequired message={result.error} /> : null}

      <WorkspaceHeader
        label="Client"
        title={client.name}
        meta={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {client.primaryContactEmail ? (
              <a href={`mailto:${client.primaryContactEmail}`} className="inline-flex items-center gap-1.5 hover:text-neutral-900">
                <Mail className="size-3.5" aria-hidden="true" />
                {client.primaryContactEmail}
              </a>
            ) : (
              <span className="text-neutral-400">No email yet</span>
            )}
            <Badge tone={client.status === "active" ? "active" : "neutral"}>{client.status}</Badge>
          </span>
        }
        actions={
          portalProject ? (
            <ButtonLink href={`/portal/project/${portalProject.id}`} variant="outline" className="h-9 gap-2 text-[13px]">
              <ExternalLink className="size-4" aria-hidden="true" />
              Preview their portal
            </ButtonLink>
          ) : null
        }
      />

      <div className="grid grid-cols-2 gap-4 rounded-2xl border border-neutral-200 p-4 sm:grid-cols-5">
        <div>
          <p className="text-[11px] text-neutral-400">Invoiced</p>
          <p className="mt-0.5 text-[15px] font-semibold tabular-nums">{euro(income.invoiced)}</p>
        </div>
        <div>
          <p className="text-[11px] text-neutral-400">Still to receive</p>
          <p className="mt-0.5 text-[15px] font-semibold tabular-nums">{euro(income.due + income.upcoming)}</p>
        </div>
        <div>
          <p className="text-[11px] text-neutral-400">Projects</p>
          <p className="mt-0.5 text-[15px] font-semibold tabular-nums">{client.projects.length}</p>
        </div>
        <div>
          <p className="text-[11px] text-neutral-400">Active</p>
          <p className="mt-0.5 text-[15px] font-semibold tabular-nums">{client.projects.filter((project) => project.status === "active").length}</p>
        </div>
        <div>
          <p className="text-[11px] text-neutral-400">Open deliverables</p>
          <p className="mt-0.5 text-[15px] font-semibold tabular-nums">{openDeliverables}</p>
        </div>
      </div>

      <ContentSection title="Income" description="Every job invoiced to this client. Team only.">
        <details className="smooth-details group rounded-2xl border border-dashed border-neutral-300 bg-white open:border-solid open:border-neutral-200">
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold hover:bg-neutral-50 [&::-webkit-details-marker]:hidden">
            <span className="flex size-6 items-center justify-center rounded-full border bg-neutral-50 text-neutral-500 transition-transform group-open:rotate-45">+</span>
            Add income for {client.name}
          </summary>
          <div className="border-t border-neutral-100 p-4">
            <EntryForm clients={options.clients} projects={options.projects.filter((project) => project.clientId === client.id)} fixed={{ clientId: client.id }} />
          </div>
        </details>
        <EntriesTable entries={entriesResult.data} clients={options.clients} projects={options.projects} hideClientColumn />
      </ContentSection>

      <ContentSection title="Projects" description="Everything you've run with this client.">
        {client.projects.length ? (
          <ProjectsList projects={client.projects} mode="admin" />
        ) : (
          <p className="rounded-2xl border border-dashed border-neutral-200 px-4 py-6 text-sm text-neutral-500">No projects for this client yet.</p>
        )}
      </ContentSection>
    </AppWorkspace>
  );
}
