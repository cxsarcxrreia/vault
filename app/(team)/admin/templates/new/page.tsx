import { AppWorkspace, WorkspaceHeader } from "@/components/layout/app-workspace";
import { ServiceTemplateBuilderForm } from "@/components/templates/service-template-builder-form";
import { toBuilderInitial } from "@/components/templates/template-builder-initial";
import { ButtonLink } from "@/components/ui/button";
import { getProjectTemplates } from "@/features/projects/queries";

type NewTemplatePageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function NewTemplatePage({ searchParams }: NewTemplatePageProps) {
  const params = searchParams ? await searchParams : {};
  const source = params.source === "project-draft" ? "project-draft" : "templates";
  const fromId = typeof params.from === "string" ? params.from : null;
  const backHref = source === "project-draft" ? "/admin/projects?resumeDraft=1" : "/admin/templates";
  const original = fromId ? (await getProjectTemplates()).data.find((template) => template.id === fromId) : undefined;

  return (
    <AppWorkspace width="wide">
      <WorkspaceHeader
        label="Templates"
        title={original ? `Duplicate ${original.name}` : "New template"}
        meta={
          source === "project-draft"
            ? "Build the timeline for this service. You'll return to your draft project afterwards."
            : "Lay out the phases this kind of service goes through."
        }
        actions={
          <ButtonLink href={backHref} variant="outline" className="h-9 text-[13px]">
            Back
          </ButtonLink>
        }
      />
      <ServiceTemplateBuilderForm source={source} initial={original ? toBuilderInitial(original, "duplicate") : undefined} />
    </AppWorkspace>
  );
}
