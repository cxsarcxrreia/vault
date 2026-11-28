import { AppShell } from "@/components/layout/app-shell";
import { getRecentProjectLinks } from "@/features/projects/queries";

const navItems = [{ href: "/portal", label: "Projects" }];

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const recentProjects = await getRecentProjectLinks("portal");

  return (
    <AppShell area="Client portal" navItems={navItems} recentProjects={recentProjects}>
      {children}
    </AppShell>
  );
}
