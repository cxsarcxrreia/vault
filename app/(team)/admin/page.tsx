import Image from "next/image";
import Link from "next/link";
import { Reveal, TypingText } from "@/components/motion/reveal";
import { AdminHomeRecentProjects } from "@/components/project/admin-home-recent-projects";
import { HomeInbox } from "@/components/project/home-inbox";
import { SetupRequired } from "@/components/shared/setup-required";
import {
  getAdminDashboardMetrics,
  getAdminProjects,
  getCurrentProfile
} from "@/features/projects/queries";
import { buildTeamInbox } from "@/features/projects/activity";

const workspaceFont = {
  fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
  letterSpacing: "0"
};

const welcomeFont = {
  fontFamily: '"NdOT 57", Inter, ui-sans-serif, system-ui, sans-serif',
  letterSpacing: "0"
};

const quickActions: Array<{
  label: string;
  href: string;
  imageSrc: string;
  imageAlt: string;
}> = [
  { label: "New project", href: "/admin/projects?new=1", imageSrc: "/quick-actions/squarepen.png", imageAlt: "" },
  { label: "New template", href: "/admin/templates/new", imageSrc: "/quick-actions/workflow.png", imageAlt: "" },
  { label: "All projects", href: "/admin/projects", imageSrc: "/quick-actions/dotted-dashboard.png", imageAlt: "" },
  { label: "Clients", href: "/admin/clients", imageSrc: "/quick-actions/users-round.png", imageAlt: "" }
];

function getFirstName(fullName?: string | null) {
  const trimmed = fullName?.trim();

  if (!trimmed) {
    return null;
  }

  return trimmed.split(/\s+/)[0] ?? null;
}

function QuickActionCard({ action }: { action: (typeof quickActions)[number] }) {
  return (
    <Link href={action.href} className="group flex min-w-0 flex-col items-center gap-3">
      <span className="flex size-[118px] items-center justify-center rounded-[20px] border border-neutral-200/70 bg-neutral-100 transition duration-200 group-hover:-translate-y-0.5 group-hover:bg-neutral-200">
        <Image
          src={action.imageSrc}
          alt={action.imageAlt}
          width={42}
          height={42}
          className="size-[42px] object-contain opacity-85 transition-opacity group-hover:opacity-95"
          aria-hidden="true"
        />
      </span>
      <span className="text-center text-[12px] font-medium leading-none text-neutral-800">{action.label}</span>
    </Link>
  );
}

const quickActionDelayStart = 220;
const quickActionDelayStep = 110;

export default async function AdminPage() {
  const [metricsResult, projectsResult, profile] = await Promise.all([
    getAdminDashboardMetrics(),
    getAdminProjects(),
    getCurrentProfile()
  ]);
  const metrics = metricsResult.data;
  const inbox = buildTeamInbox(projectsResult.data);
  const firstName = getFirstName(profile?.full_name);
  const welcomeText = firstName ? `Welcome back, ${firstName}` : "Welcome back";
  const setupMessage = metricsResult.setupRequired
    ? metricsResult.error
    : projectsResult.setupRequired
      ? projectsResult.error
      : null;

  return (
    <div className="min-h-screen bg-white px-5 pb-16 pt-16 md:px-10 md:pb-24 md:pt-32 xl:pt-40" style={workspaceFont}>
      <div className="mx-auto w-full max-w-[920px] space-y-10">
        {setupMessage ? <SetupRequired message={setupMessage} /> : null}

        <header className="space-y-1.5">
          <Reveal delay={80} distance={8}>
            <p className="text-[12px] font-medium leading-none text-neutral-900/45">My Workspace</p>
          </Reveal>
          <h1 className="text-[24px] font-semibold leading-tight tracking-normal text-neutral-900 sm:text-[26px]" style={welcomeFont}>
            <TypingText text={welcomeText} delay={1120} duration={880} />
          </h1>
        </header>

        <section aria-label="Quick actions" className="grid grid-cols-2 gap-x-5 gap-y-6 sm:inline-grid sm:grid-cols-4">
          {quickActions.map((action, index) => (
            <Reveal
              key={action.label}
              delay={quickActionDelayStart + index * quickActionDelayStep}
              direction="right"
              distance={16}
            >
              <QuickActionCard action={action} />
            </Reveal>
          ))}
        </section>

        <div className="grid gap-10 pt-2 lg:grid-cols-[minmax(0,1.45fr)_minmax(260px,0.85fr)] lg:gap-12">
          <Reveal delay={600}>
            <HomeInbox needsYou={inbox.needsYou} waitingOnClient={inbox.waitingOnClient} />
          </Reveal>

          <Reveal delay={700}>
            <div className="space-y-10">
              <AdminHomeRecentProjects projects={projectsResult.data} />
              <p className="text-[12px] text-neutral-400">
                {metrics.activeProjects} active {metrics.activeProjects === 1 ? "project" : "projects"}
                {metrics.readyToActivate ? ` · ${metrics.readyToActivate} ready to activate` : ""}
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
