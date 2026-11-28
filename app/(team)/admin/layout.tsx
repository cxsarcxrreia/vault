import { AppShell } from "@/components/layout/app-shell";
import { getCurrentOrganizationIdentity, getRecentProjectLinks } from "@/features/projects/queries";

const navItems = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/insights", label: "Insights" },
  { href: "/admin/entries", label: "Income" },
  { href: "/admin/clients", label: "Clients" },
  { href: "/admin/projects", label: "Projects" },
  { href: "/admin/templates", label: "Templates" },
  { href: "/admin/billing", label: "Billing" }
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [organization, recentProjects] = await Promise.all([getCurrentOrganizationIdentity(), getRecentProjectLinks("admin")]);
  const brandLabel = organization ? `${organization.name} | VAULT(TM)` : "VAULT(TM)";

  return (
    <AppShell area="Team panel" navItems={navItems} brandLabel={brandLabel} recentProjects={recentProjects}>
      {children}
    </AppShell>
  );
}
