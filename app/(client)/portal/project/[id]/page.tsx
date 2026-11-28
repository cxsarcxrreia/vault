import { ContentSection } from "@/components/layout/content-section";
import { AppWorkspace } from "@/components/layout/app-workspace";
import { DeliverableApprovalCount } from "@/components/deliverables/deliverable-approval-count";
import { DeliverablesList } from "@/components/deliverables/deliverables-list";
import { DocumentList } from "@/components/documents/document-list";
import { ProjectHeader } from "@/components/project/project-header";
import { ProjectSectionNav } from "@/components/project/project-section-nav";
import { RecentClientProjectTracker } from "@/components/project/recent-project-tracker";
import { MacroTimeline, MacroTimelineViewToggle, type MacroTimelineDisplayMode } from "@/components/project/timeline";
import { ResponsibilityList } from "@/components/responsibilities/responsibility-list";
import { FormMessage } from "@/components/shared/form-message";
import { SetupRequired } from "@/components/shared/setup-required";
import { Card, CardContent } from "@/components/ui/card";
import { getDocumentPhaseOrderForProjectPhases, normalizeDocumentPhaseKey } from "@/features/documents/phases";
import { getCurrentProfile, getProjectDetail } from "@/features/projects/queries";
import { getMainProjectState } from "@/features/projects/state";

type PortalProjectPageProps = {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function PortalProjectPage({ params, searchParams }: PortalProjectPageProps) {
  const { id } = await params;
  const query = searchParams ? await searchParams : {};
  const commentsFocusId = typeof query.comments === "string" ? query.comments : null;
  const timelineView: MacroTimelineDisplayMode = query.timeline === "cards" ? "cards" : "nodes";
  const selectedDocumentPhase = normalizeDocumentPhaseKey(typeof query.phase === "string" ? query.phase : null);
  const [profile, result] = await Promise.all([getCurrentProfile(), getProjectDetail(id)]);
  const project = result.data;
  const isTeamPreview = profile?.user_type === "team";

  if (!project) {
    return (
      <AppWorkspace width="wide">
        {result.setupRequired ? <SetupRequired message={result.error} /> : null}
        <FormMessage type="error">{result.error ?? "Project not found."}</FormMessage>
      </AppWorkspace>
    );
  }

  const clientMode = project.status === "active" && !isTeamPreview ? "client" : "readonly";
  const basePath = `/portal/project/${project.id}`;
  const documentPhaseOrder = getDocumentPhaseOrderForProjectPhases(project.phases);
  const visibleDocuments = project.documents.filter((document) => document.visibleToClient);
  const waitingForReview = project.deliverables.filter((deliverable) => deliverable.status === "ready_for_review").length;

  return (
    <AppWorkspace width="wide">
      <RecentClientProjectTracker
        project={{
          id: project.id,
          name: project.name,
          state: getMainProjectState(project)
        }}
      />
      {isTeamPreview ? (
        <FormMessage type="info">
          You&apos;re previewing the client portal from a team account. Approve and revision buttons only appear for the client.
        </FormMessage>
      ) : null}
      {project.status !== "active" ? (
        <FormMessage type="info">
          This project is {getMainProjectState(project).toLowerCase()}. Everything stays available to view.
        </FormMessage>
      ) : null}
      {result.setupRequired ? <SetupRequired message={result.error} /> : null}

      <ProjectHeader project={{ ...project, documents: visibleDocuments }} mode="client" />

      <ProjectSectionNav
        sections={[
          { id: "overview", label: "Overview" },
          { id: "deliverables", label: "Deliverables", count: waitingForReview || project.deliverables.length, attention: waitingForReview > 0 },
          { id: "timeline", label: "Timeline" },
          { id: "documents", label: "Documents", count: visibleDocuments.length },
          { id: "responsibilities", label: "Who does what" }
        ]}
      />

      <div className="space-y-12">
        <ContentSection
          id="deliverables"
          title={
            <span className="inline-flex items-center gap-2">
              Deliverables
              <DeliverableApprovalCount deliverables={project.deliverables} />
            </span>
          }
          description={waitingForReview ? "Some items are waiting for your review." : "Review links, approvals and revisions."}
        >
          <DeliverablesList deliverables={project.deliverables} projectId={project.id} mode={clientMode} commentsFocusId={commentsFocusId} />
        </ContentSection>

        <ContentSection
          id="timeline"
          title="Timeline"
          description="Where the project is overall."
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
            basePath={basePath}
            displayMode={timelineView}
            isProjectPaused={project.status === "paused"}
            mode="readonly"
            selectedPhaseKey={selectedDocumentPhase}
          />
        </ContentSection>

        <ContentSection id="documents" title="Documents" description="Proposals, contracts and references shared with you.">
          <DocumentList
            documents={visibleDocuments}
            activePhaseKey={selectedDocumentPhase}
            phaseOrder={documentPhaseOrder}
            basePath={basePath}
            timelineView={timelineView}
          />
        </ContentSection>

        <ContentSection id="responsibilities" title="Who does what" description="What the agency handles, and what we need from you.">
          <ResponsibilityList items={project.responsibilities} />
        </ContentSection>

        {project.supportsCalendar ? (
          <ContentSection title="Calendar" description="Placeholder for recurring retainer cycles.">
            <Card className="rounded-2xl border-neutral-200 shadow-none">
              <CardContent>
                <p className="text-sm text-muted-foreground">Calendar visibility will be added for recurring retainers.</p>
              </CardContent>
            </Card>
          </ContentSection>
        ) : null}
      </div>
    </AppWorkspace>
  );
}
