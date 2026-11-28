import { AppWorkspace, WorkspaceHeader } from "@/components/layout/app-workspace";
import { EntriesTable } from "@/components/finance/entries-table";
import { EntryForm } from "@/components/finance/entry-form";
import { FormMessage } from "@/components/shared/form-message";
import { ButtonLink } from "@/components/ui/button";
import { getEntryOptions } from "@/features/finance/options";
import { getWorkEntries } from "@/features/finance/queries";

type PageProps = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

export default async function EntriesPage({ searchParams }: PageProps) {
  const params = searchParams ? await searchParams : {};
  const state = params.state === "due" || params.state === "upcoming" || params.state === "paid" ? params.state : "all";
  const [entriesResult, options] = await Promise.all([getWorkEntries(), getEntryOptions()]);

  return (
    <AppWorkspace width="wide">
      <WorkspaceHeader
        label="Business"
        title="Income"
        meta="Every job you've invoiced. Link entries to a client and project to see them in insights and budgets."
        actions={
          <ButtonLink href="/admin/insights" variant="outline" className="h-9 text-[13px]">
            Insights
          </ButtonLink>
        }
      />
      {entriesResult.error ? <FormMessage type="warning">{entriesResult.error}</FormMessage> : null}
      {entriesResult.demo ? <FormMessage type="info">Sample data (demo mode). Saving isn&apos;t available.</FormMessage> : null}

      <details className="smooth-details group rounded-2xl border border-neutral-200 bg-white" open={!entriesResult.data.length}>
        <summary className="flex cursor-pointer list-none items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-neutral-900 hover:bg-neutral-50 [&::-webkit-details-marker]:hidden">
          <span className="flex size-6 items-center justify-center rounded-full border bg-neutral-50 text-neutral-500 transition-transform group-open:rotate-45">+</span>
          Add income
        </summary>
        <div className="border-t border-neutral-100 p-4">
          <EntryForm clients={options.clients} projects={options.projects} />
        </div>
      </details>

      <EntriesTable entries={entriesResult.data} clients={options.clients} projects={options.projects} initialState={state} />
    </AppWorkspace>
  );
}
