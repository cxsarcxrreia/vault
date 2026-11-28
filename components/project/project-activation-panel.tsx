import { ActionForm } from "@/components/shared/action-form";
import { activateProject, confirmPayment, syncClientPortalAccess, updateDealStatus } from "@/features/projects/actions/lifecycle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronDown } from "lucide-react";
import { CardContent } from "@/components/ui/card";
import type { Project } from "@/types/domain";

export function ProjectActivationPanel({ project }: { project: Project }) {
  const proposalApproved = project.preActivationStatus === "proposal_approved" || project.activationState === "proposal_approved";
  const paymentConfirmed = project.activationState === "payment_confirmed" || project.status === "payment_confirmed";
  const canActivate = paymentConfirmed;
  const isActive = project.activationState === "activated";
  const isSuspended = project.status === "paused" || project.status === "archived";
  const proposalLocked = paymentConfirmed || isActive || isSuspended || project.status === "complete";
  const primaryStatus = isActive ? "Portal active" : paymentConfirmed ? "Payment confirmed" : proposalApproved ? "Proposal approved" : "In proposal";
  const proposalStatusValue = ["draft", "proposal_sent", "proposal_approved"].includes(project.preActivationStatus ?? "")
    ? project.preActivationStatus
    : proposalApproved
      ? "proposal_approved"
      : "draft";

  if (isActive) {
    return null;
  }

  return (
    <details className="group rounded-2xl border border-neutral-200 bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 py-3 transition-colors hover:bg-neutral-50 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block text-sm font-semibold text-neutral-900">Activation options</span>
          <span className="block text-xs text-neutral-500">Change the proposal status or jump a step. The usual next step is in the header above.</span>
        </span>
        <span className="flex items-center gap-2">
          <Badge tone={isActive ? "active" : paymentConfirmed || proposalApproved ? "waiting" : "neutral"}>{primaryStatus}</Badge>
          <ChevronDown className="size-4 text-neutral-400 transition-transform group-open:rotate-180" aria-hidden="true" />
        </span>
      </summary>
      <CardContent className="grid items-stretch gap-4 border-t border-neutral-100 lg:grid-cols-4">
        <ActionForm action={updateDealStatus} className="flex h-full flex-col gap-3">
          <input type="hidden" name="projectId" value={project.id} />
          <label className="space-y-2">
            <span className="text-sm font-medium">Proposal status</span>
            <select
              name="status"
              defaultValue={proposalStatusValue}
              disabled={proposalLocked}
              className="h-10 w-full rounded-md border bg-background px-3 text-sm disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="draft">Draft</option>
              <option value="proposal_sent">Proposal sent</option>
              <option value="proposal_approved">Proposal approved</option>
            </select>
          </label>
          <Button type="submit" variant="outline" disabled={proposalLocked} className="mt-auto w-fit">Update proposal</Button>
        </ActionForm>
        <ActionForm action={confirmPayment} className="flex h-full flex-col gap-3">
          <input type="hidden" name="projectId" value={project.id} />
          <p className="text-sm text-muted-foreground">Use this after the proposal is approved and payment or deposit is confirmed outside the app.</p>
          <Button type="submit" variant="outline" disabled={!proposalApproved || paymentConfirmed || isActive || isSuspended} className="mt-auto w-fit">Confirm payment</Button>
        </ActionForm>
        <ActionForm action={activateProject} className="flex h-full flex-col gap-3">
          <input type="hidden" name="projectId" value={project.id} />
          <p className="text-sm text-muted-foreground">Activation makes the project visible in the client portal.</p>
          <Button type="submit" disabled={!canActivate || isActive || isSuspended} className="mt-auto w-fit">Activate portal</Button>
        </ActionForm>
        <ActionForm action={syncClientPortalAccess} className="flex h-full flex-col gap-3">
          <input type="hidden" name="projectId" value={project.id} />
          <p className="text-sm text-muted-foreground">Creates or repairs the primary client contact portal membership.</p>
          <Button type="submit" variant="outline" disabled={!isActive || isSuspended} className="mt-auto w-fit">Sync client access</Button>
        </ActionForm>
      </CardContent>
    </details>
  );
}
