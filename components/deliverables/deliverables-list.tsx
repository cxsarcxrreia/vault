import { DeliverableCard } from "@/components/deliverables/deliverable-card";
import type { Deliverable } from "@/types/domain";

export function DeliverablesList({
  deliverables,
  projectId,
  mode = "readonly",
  commentsDefaultOpen = false,
  commentsFocusId
}: {
  deliverables: Deliverable[];
  projectId?: string;
  mode?: "admin" | "client" | "readonly";
  commentsDefaultOpen?: boolean;
  commentsFocusId?: string | null;
}) {
  if (!deliverables.length) {
    return (
      <div className="rounded-2xl border border-dashed border-neutral-200 bg-white px-4 py-6 text-center text-sm text-neutral-500">
        {mode === "admin"
          ? "No deliverables yet. Create the first one above. Add a review link and it goes straight to the client."
          : "Nothing to review yet. Deliverables will appear here as the team shares them."}
      </div>
    );
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      {deliverables.map((deliverable) => (
        <DeliverableCard
          key={deliverable.id}
          deliverable={deliverable}
          projectId={projectId}
          mode={mode}
          commentsDefaultOpen={commentsFocusId ? commentsFocusId === deliverable.id : commentsDefaultOpen}
        />
      ))}
    </div>
  );
}
