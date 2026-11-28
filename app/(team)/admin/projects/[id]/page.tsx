import { ContentSection } from "@/components/layout/content-section";
import { AppWorkspace } from "@/components/layout/app-workspace";
import { DeliverableApprovalCount } from "@/components/deliverables/deliverable-approval-count";
import { DeliverableForm } from "@/components/deliverables/deliverable-form";
import { DeliverablesList } from "@/components/deliverables/deliverables-list";
import { DocumentList } from "@/components/documents/document-list";
import { ProjectActivationPanel } from "@/components/project/project-activation-panel";
import { ProjectHeader } from "@/components/project/project-header";
import { ProjectManageMenu } from "@/components/project/project-manage-menu";
import { ProjectSectionNav } from "@/components/project/project-section-nav";
import { RecentAdminProjectTracker } from "@/components/project/recent-project-tracker";
import { MacroTimeline, MacroTimelineViewToggle, type MacroTimelineDisplayMode } from "@/components/project/timeline";
import { ResponsibilityList } from "@/components/responsibilities/responsibility-list";
import { FormMessage } from "@/components/shared/form-message";
import { SetupRequired } from "@/components/shared/setup-required";
import { getDocumentPhaseOrderForProjectPhases, normalizeDocumentPhaseKey } from "@/features/documents/phases";
import { getProjectDetail, getProjectTemplates } from "@/features/projects/queries";
import { getMainProjectState } from "@/features/projects/state";

type ProjectPageProps = {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminProjectPage({ params, searchParams }: ProjectPageProps) {
  const { id } = await params;
  const query = searchParams ? await searchParams : {};
  const commentsFocusId = typeof query.comments === "string" ? query.comments : null;
  const timelineView: MacroTimelineDisplayMode = query.timeline === "cards" ? "cards" : "nodes";
  const selectedDocumentPhase = normalizeDocumentPhaseKey(typeof query.phase === "string" ? query.phase : null);
  const [result, templatesResult] = await Promise.all([getProjectDetail(id), getProjectTemplates()]);
  const project = result.data;

  if (!project) {
    return (
      <AppWorkspace width="wide">
        {result.setupRequired ? <SetupRequired message={result.error} /> : null}
        <FormMessage type="error">{result.error ?? "Project not found."}</FormMessage>
      </AppWorkspace>
    );
  }

  const basePath = `/admin/projects/${project.id}`;
  const documentPhaseOrder = getDocumentPhaseOrderForProjectPhases(project.phases);
  const isArchived = project.status === "archived";
  const typeSuggestions =
    templatesResult.data.find((template) => template.slug === project.templateSlug)?.deliverableTypeSuggestions ?? [];
  const revisionsToDo = project.deliverables.filter((deliverable) => deliverable.status === "revision_requested").length;

  return (
    <AppWorkspace width="wide">
      <RecentAdminProjectTracker
        project={{
          id: project.id,
          name: project.name,
          state: getMainProjectState(project),
          organizationId: project.organizationId
        }}
      />
      {result.setupRequired ? <SetupRequired message={result.error} /> : null}

      <ProjectHeader project={project} mode="admin" actions={<ProjectManageMenu project={project} />} />

      <ProjectSectionNav
        sections={[
          { id: "overview", label: "Overview" },
          { id: "timeline", label: "Timeline" },
          {
            id: "deliverables",
            label: "Deliverables",
            count: revisionsToDo || project.deliverables.length,
            attention: revisionsToDo > 0
          },
          { id: "documents", label: "Documents", count: project.documents.length },
          { id: "responsibilities", label: "Who does what", count: project.responsibilities.length }
        ]}
      />

      <div className="space-y-12">
        {project.activationState !== "activated" ? <ProjectActivationPanel project={project} /> : null}

        <ContentSection
          id="timeline"
          title="Timeline"
          description="The big-picture phases. Reviews and revisions happen inside each deliverable."
          actions={
            <MacroTimelineViewToggle
              basePath={basePath}
              projectId={project.id}
              currentView={timelineView}
              selectedPhaseKey={selectedDocumentPhase}
            />
          }
        >
          <MacroTimeline
            phases={project.phases}
            projectId={project.id}
            basePath={basePath}
            displayMode={timelineView}
            isProjectPaused={project.status === "paused"}
            mode={isArchived ? "readonly" : "admin"}
            selectedPhaseKey={selectedDocumentPhase}
          />
        </ContentSection>

        <ContentSection
          id="deliverables"
          title={
            <span className="inline-flex items-center gap-2">
              Deliverables
              <DeliverableApprovalCount deliverables={project.deliverables} />
            </span>
          }
          description="Where review, approval and revisions happen."
        >
          {isArchived ? (
            <FormMessage type="info">This project is archived and read-only. Restore it to add deliverables.</FormMessage>
          ) : (
            <DeliverableForm projectId={project.id} typeSuggestions={typeSuggestions} />
          )}
          <DeliverablesList
            deliverables={project.deliverables}
            projectId={project.id}
            mode={isArchived ? "readonly" : "admin"}
            commentsFocusId={commentsFocusId}
          />
        </ContentSection>

        <ContentSection id="documents" title="Documents" description="Links to proposals, contracts and references, grouped by phase.">
          <DocumentList
            documents={project.documents}
            projectId={project.id}
            mode={isArchived ? "readonly" : "admin"}
            activePhaseKey={selectedDocumentPhase}
            phaseOrder={documentPhaseOrder}
            basePath={basePath}
            timelineView={timelineView}
          />
        </ContentSection>

        <ContentSection
          id="responsibilities"
          title="Who does what"
          description="What the agency owns, what the client owns, and what's shared. The client sees this too."
        >
          <ResponsibilityList
            items={project.responsibilities}
            projectId={project.id}
            presets={project.responsibilityPresets}
            mode={isArchived ? "readonly" : "admin"}
          />
        </ContentSection>
      </div>
    </AppWorkspace>
  );
}
