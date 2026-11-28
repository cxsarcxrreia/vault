import Link from "next/link";
import { ArrowRight, Clock, Inbox, MessageSquareWarning, Send } from "lucide-react";
import type { InboxItem } from "@/features/projects/activity";
import { cn } from "@/lib/utils/cn";

const kindStyle: Record<InboxItem["kind"], { icon: typeof Inbox; className: string }> = {
  revision: { icon: MessageSquareWarning, className: "bg-orange-50 text-orange-600" },
  overdue: { icon: Clock, className: "bg-red-50 text-red-600" },
  next_step: { icon: ArrowRight, className: "bg-sky-50 text-sky-600" },
  waiting_client: { icon: Send, className: "bg-amber-50 text-amber-600" }
};

function InboxRow({ item }: { item: InboxItem }) {
  const { icon: Icon, className } = kindStyle[item.kind];

  return (
    <li>
      <Link href={item.href} className="group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-neutral-50">
        <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", className)}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium text-neutral-900">{item.title}</span>
          <span className="block truncate text-[12px] text-neutral-500">
            {item.projectName} · {item.detail}
          </span>
        </span>
        <ArrowRight className="size-4 shrink-0 text-neutral-300 transition-colors group-hover:text-neutral-600" aria-hidden="true" />
      </Link>
    </li>
  );
}

/** "What's waiting" list on the team home: what needs the team now, then what's with clients. */
export function HomeInbox({ needsYou, waitingOnClient }: { needsYou: InboxItem[]; waitingOnClient: InboxItem[] }) {
  return (
    <section className="space-y-4" aria-labelledby="home-inbox-title">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="home-inbox-title" className="text-[15px] font-semibold leading-none text-neutral-900">
          What&apos;s waiting
        </h2>
        <span className="text-[12px] text-neutral-400">
          {needsYou.length} for you · {waitingOnClient.length} with clients
        </span>
      </div>

      <div className="rounded-2xl border border-neutral-200 bg-white p-2">
        {needsYou.length ? (
          <ul>
            {needsYou.slice(0, 8).map((item) => (
              <InboxRow key={item.key} item={item} />
            ))}
          </ul>
        ) : (
          <div className="flex items-center gap-3 px-3 py-4">
            <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Inbox className="size-4" aria-hidden="true" />
            </span>
            <p className="text-[13px] text-neutral-600">You&apos;re all caught up. Nothing needs your action right now.</p>
          </div>
        )}

        {waitingOnClient.length ? (
          <div className="mt-1 border-t border-neutral-100 pt-1">
            <p className="px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-neutral-400">With clients</p>
            <ul>
              {waitingOnClient.slice(0, 5).map((item) => (
                <InboxRow key={item.key} item={item} />
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}
