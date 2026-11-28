import type { ReactNode } from "react";
import { ArrowRight, CalendarDays, Check, Pause, Archive } from "lucide-react";
import { HealthBadge } from "@/components/project/health-badge";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { activateProject, confirmPayment, updateDealStatus } from "@/features/projects/actions/lifecycle";
import { getProjectHealth } from "@/features/projects/health";
import { LIFECYCLE_STAGES, NEXT_STEP_COPY, formatArchiveReason, getProjectLifecycle, type LifecycleNextStep } from "@/features/projects/state";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/format";
import type { Project } from "@/types/domain";

const titleFont = { fontFamily: '"NdOT 57", Inter, ui-sans-serif, system-ui, sans-serif', letterSpacing: "0" };

function NextStepButton({ projectId, step }: { projectId: string; step: Exclude<LifecycleNextStep, null> }) {
  const copy = NEXT_STEP_COPY[step];
  const action = step === "confirm_payment" ? confirmPayment : step === "activate" ? activateProject : updateDealStatus;

  return (
    <ActionForm action={action} className="flex flex-col items-start gap-1 sm:items-end">
      <input type="hidden" name="projectId" value={projectId} />
      {step === "send_proposal" ? <input type="hidden" name="status" value="proposal_sent" /> : null}
      {step === "approve_proposal" ? <input type="hidden" name="status" value="proposal_approved" /> : null}
      <SubmitButton className="h-9 gap-2 px-3 text-[13px]">
        {copy.label}
        <ArrowRight className="size-4" aria-hidden="true" />
      </SubmitButton>
      <span className="text-[11px] text-neutral-500">{copy.hint}</span>
    </ActionForm>
  );
}

function LifecycleStepper({ project, mode }: { project: Project; mode: "admin" | "client" }) {
  const lifecycle = getProjectLifecycle(project);
  // Clients only ever see activated projects, so the pre-activation steps would be noise.
  const stages = mode === "client" ? LIFECYCLE_STAGES.filter((stage) => stage.key === "active" || stage.key === "complete") : LIFECYCLE_STAGES;
  const currentIndex = stages.findIndex((stage) => stage.key === lifecycle.stage);

  return (
    <ol className="flex flex-wrap items-center gap-x-1 gap-y-2" aria-label="Project lifecycle">
      {stages.map((stage, index) => {
        const done = index < currentIndex;
        const current = index === currentIndex;

        return (
          <li key={stage.key} className="flex items-center gap-1">
            <span
              aria-current={current ? "step" : undefined}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium",
                done && "text-neutral-500",
                current && !lifecycle.hold && "bg-neutral-900 text-white",
                current && lifecycle.hold === "paused" && "bg-amber-100 text-amber-900",
                current && lifecycle.hold === "archived" && "bg-neutral-200 text-neutral-700",
                !done && !current && "text-neutral-400"
              )}
            >
              {done ? <Check className="size-3" aria-hidden="true" /> : null}
              {current && lifecycle.hold === "paused" ? <Pause className="size-3" aria-hidden="true" /> : null}
              {current && lifecycle.hold === "archived" ? <Archive className="size-3" aria-hidden="true" /> : null}
              {mode === "client" ? stage.clientLabel : stage.label}
              {current && lifecycle.hold ? ` · ${lifecycle.hold}` : null}
            </span>
            {index < stages.length - 1 ? <span className={cn("h-px w-3", done ? "bg-neutral-400" : "bg-neutral-200")} aria-hidden="true" /> : null}
          </li>
        );
      })}
    </ol>
  );
}

function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: "warning" | "attention" }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] text-neutral-400">{label}</p>
      <p
        className={cn(
          "mt-0.5 text-[15px] font-semibold tabular-nums text-neutral-900",
          tone === "warning" && "text-amber-700",
          tone === "attention" && "text-orange-700"
        )}
      >
        {value}
      </p>
    </div>
  );
}

/**
 * Top of a project page: who/what, the single lifecycle stepper with its next step,
 * and the headline numbers that used to live in the separate "Completion" section.
 */
export function ProjectHeader({ project, mode, actions }: { project: Project; mode: "admin" | "client"; actions?: ReactNode }) {
  const lifecycle = getProjectLifecycle(project);
  const total = project.deliverables.length;
  const approved = project.deliverables.filter((deliverable) => deliverable.status === "approved" || deliverable.status === "delivered").length;
  const waitingOnClient = project.deliverables.filter((deliverable) => deliverable.status === "ready_for_review").length;
  const revisionsToDo = project.deliverables.filter((deliverable) => deliverable.status === "revision_requested").length;
  const sharedDocuments = project.documents.filter((document) => document.visibleToClient).length;
  const archiveReason = lifecycle.hold === "archived" ? formatArchiveReason(project.archiveReason) : null;

  return (
    <header id="overview" className="scroll-mt-24 space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <p className="text-[12px] font-medium text-neutral-500">{project.clientName}</p>
          <h1 className="text-[24px] font-semibold leading-tight text-neutral-900 sm:text-[26px]" style={titleFont}>
            {project.name}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-neutral-500">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-3.5" aria-hidden="true" />
              {formatDate(project.startsOn)} – {formatDate(project.endsOn)}
            </span>
            <span>Now: {project.currentPhase}</span>
            {mode === "admin" ? <span>{project.templateName}</span> : null}
            {archiveReason ? <span className="capitalize">Archived · {archiveReason}</span> : null}
          </div>
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>

      {project.summary && project.summary !== "No summary yet." ? (
        <p className="max-w-3xl text-[13px] leading-6 text-neutral-600">{project.summary}</p>
      ) : null}

      <div className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-neutral-50/50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <LifecycleStepper project={project} mode={mode} />
        {mode === "admin" && lifecycle.next ? <NextStepButton projectId={project.id} step={lifecycle.next} /> : null}
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Deliverables approved" value={`${approved} / ${total}`} />
        <Stat
          label={mode === "client" ? "Waiting for your review" : "Waiting on client"}
          value={waitingOnClient}
          tone={waitingOnClient && mode === "client" ? "warning" : undefined}
        />
        <Stat
          label={mode === "client" ? "Changes in progress" : "Revisions to do"}
          value={revisionsToDo}
          tone={revisionsToDo && mode === "admin" ? "attention" : undefined}
        />
        {mode === "admin" ? (
          <div className="min-w-0">
            <p className="text-[11px] text-neutral-400">Health</p>
            <HealthBadge health={getProjectHealth(project)} className="mt-1" />
          </div>
        ) : (
          <Stat label="Shared documents" value={sharedDocuments} />
        )}
      </div>
    </header>
  );
}
