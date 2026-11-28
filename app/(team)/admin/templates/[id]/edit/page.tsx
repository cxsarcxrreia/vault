import { AppWorkspace, WorkspaceHeader } from "@/components/layout/app-workspace";
import { FormMessage } from "@/components/shared/form-message";
import { ServiceTemplateBuilderForm } from "@/components/templates/service-template-builder-form";
import { toBuilderInitial } from "@/components/templates/template-builder-initial";
import { ButtonLink } from "@/components/ui/button";
import { getProjectTemplates } from "@/features/projects/queries";

export default async function EditTemplatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const template = (await getProjectTemplates()).data.find((item) => item.id === id);

  return (
    <AppWorkspace width="wide">
      <WorkspaceHeader
        label="Templates"
        title={template ? `Edit ${template.name}` : "Edit template"}
        meta="Changes apply to new projects. Projects already created keep their own timeline."
        actions={
          <ButtonLink href="/admin/templates" variant="outline" className="h-9 text-[13px]">
            Back
          </ButtonLink>
        }
      />
      {!template ? (
        <FormMessage type="error">That template couldn&apos;t be found.</FormMessage>
      ) : !template.isCustom ? (
        <FormMessage type="info">Standard templates can&apos;t be edited. Duplicate it from the templates list to make your own version.</FormMessage>
      ) : (
        <ServiceTemplateBuilderForm initial={toBuilderInitial(template, "edit")} />
      )}
    </AppWorkspace>
  );
}
