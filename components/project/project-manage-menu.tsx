"use client";

import { CheckCircle2, Pause, Play, RotateCcw, SlidersHorizontal } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { MenuItem, PopoverMenu } from "@/components/ui/popover-menu";
import { archiveProject, pauseProject, restoreProject, resumeProject } from "@/features/projects/actions/lifecycle";
import type { Project } from "@/types/domain";

export function ProjectManageMenu({ project }: { project: Project }) {
  const isArchived = project.status === "archived";
  const isPaused = project.status === "paused";
  const canComplete = project.status === "active" || project.status === "paused" || project.status === "complete";

  return (
    <PopoverMenu
      label="Manage project"
      panelClassName="w-72 p-2"
      trigger={
        <span className="inline-flex h-9 items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 text-[13px] font-medium text-neutral-800 transition-colors hover:bg-neutral-50">
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          Manage
        </span>
      }
    >
      {canComplete ? (
        <ActionForm action={archiveProject}>
          <input type="hidden" name="projectId" value={project.id} />
          <input type="hidden" name="archiveReason" value="completed" />
          <MenuItem type="submit">
            <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
            <span>
              <span className="block font-medium">Complete project</span>
              <span className="block text-[11px] text-neutral-500">Archive it as finished.</span>
            </span>
          </MenuItem>
        </ActionForm>
      ) : null}

      {!isArchived && (isPaused || project.status === "active") ? (
        <ActionForm action={isPaused ? resumeProject : pauseProject}>
          <input type="hidden" name="projectId" value={project.id} />
          <MenuItem type="submit">
            {isPaused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
            <span>
              <span className="block font-medium">{isPaused ? "Resume project" : "Pause project"}</span>
              <span className="block text-[11px] text-neutral-500">
                {isPaused ? "Back to active work." : "Keeps it visible, stops the clock."}
              </span>
            </span>
          </MenuItem>
        </ActionForm>
      ) : null}

      {isArchived ? (
        <ActionForm action={restoreProject}>
          <input type="hidden" name="projectId" value={project.id} />
          <MenuItem type="submit">
            <RotateCcw className="size-4" aria-hidden="true" />
            <span className="font-medium">Restore project</span>
          </MenuItem>
        </ActionForm>
      ) : (
        <ActionForm action={archiveProject} className="mt-1 space-y-2 border-t border-neutral-100 px-3 pb-2 pt-3">
          <input type="hidden" name="projectId" value={project.id} />
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-neutral-500">Archive with reason</span>
            <select name="archiveReason" defaultValue="cancelled" className="h-9 w-full rounded-lg border border-neutral-200 bg-white px-2 text-[13px]">
              <option value="cancelled">Cancelled</option>
              <option value="duplicate">Duplicate</option>
              <option value="expired">Expired</option>
              <option value="completed">Completed</option>
            </select>
          </label>
          <SubmitButton variant="outline" className="h-8 w-full text-[13px]">
            Archive project
          </SubmitButton>
        </ActionForm>
      )}
    </PopoverMenu>
  );
}
