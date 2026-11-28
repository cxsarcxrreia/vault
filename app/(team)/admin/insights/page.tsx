import { AppWorkspace, WorkspaceHeader } from "@/components/layout/app-workspace";
import { GoalsForm } from "@/components/finance/goals-form";
import { Breakdown, GoalRing, Kpi, RevenueOutlook } from "@/components/finance/insight-parts";
import { RevenueChart } from "@/components/finance/revenue-chart";
import { FormMessage } from "@/components/shared/form-message";
import { ButtonLink } from "@/components/ui/button";
import { getArea } from "@/features/finance/constants";
import {
  areaTotals,
  clientTotals,
  euro,
  goalForMonth,
  goalForYear,
  inScope,
  localToday,
  median,
  projectPotential,
  totals,
  yearProjection
} from "@/features/finance/metrics";
import { getRevenueGoals, getWorkEntries } from "@/features/finance/queries";
import { getAdminProjects } from "@/features/projects/queries";

// Categorical order for clients (validated palette); everything past the 7th folds into "Other clients".
const CLIENT_COLORS = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300", "#6250d6"];

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-[15px] font-semibold text-neutral-900">{title}</h2>
        {description ? <p className="mt-1 text-[13px] text-neutral-500">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

export default async function InsightsPage() {
  const [entriesResult, goals, projectsResult] = await Promise.all([getWorkEntries(), getRevenueGoals(), getAdminProjects()]);
  const entries = entriesResult.data;
  const today = localToday();
  const year = today.slice(0, 4);
  const month = today.slice(0, 7);
  const all = totals(entries, today);
  const thisYear = entries.filter((entry) => entry.date.startsWith(year));
  const yearTotals = totals(thisYear, today);
  const scoped = entries.filter((entry) => inScope(entry, goals.scope));
  const scopeLabel = goals.scope === "all" ? "all income" : getArea(goals.scope).label;
  const monthValue = scoped.filter((entry) => entry.date.startsWith(month)).reduce((sum, entry) => sum + entry.amount, 0);
  const yearValue = scoped.filter((entry) => entry.date.startsWith(year)).reduce((sum, entry) => sum + entry.amount, 0);
  const monthGoal = goalForMonth(goals, month);
  const yearGoal = goalForYear(goals, year);
  const dayOfMonth = Number(today.slice(8, 10));
  const daysInMonth = new Date(Number(year), Number(today.slice(5, 7)), 0).getDate();
  const monthEndProjection = (monthValue / dayOfMonth) * daysInMonth;
  const scopedYearJobs = scoped.filter((entry) => entry.date.startsWith(year)).map((entry) => entry.amount);
  const potential = projectPotential(projectsResult.data, entries);
  const due = entries.filter((entry) => !entry.paid && entry.date <= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  const upcoming = entries.filter((entry) => !entry.paid && entry.date > today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  const areaRows = areaTotals(thisYear).map((area) => ({ key: area.key, label: area.label, value: area.value, share: area.share, color: area.color }));
  const clients = clientTotals(entries);
  const clientSum = clients.reduce((sum, client) => sum + client.value, 0) || 1;
  const topClients = clients.slice(0, 7);
  const rest = clients.slice(7);
  const clientRows = [
    ...topClients.map((client, index) => ({
      key: client.id ?? "none",
      label: client.name,
      value: client.value,
      share: client.value / clientSum,
      color: client.id ? CLIENT_COLORS[index] : "#9aa1ad",
      href: client.id ? `/admin/clients/${client.id}` : undefined,
      sub: `${client.count}×`
    })),
    ...(rest.length
      ? [{ key: "other", label: `Other clients (${rest.length})`, value: rest.reduce((sum, client) => sum + client.value, 0), share: rest.reduce((sum, client) => sum + client.value, 0) / clientSum, color: "#c7ccd4" }]
      : [])
  ];

  return (
    <AppWorkspace width="wide">
      <WorkspaceHeader
        label="Business"
        title="Insights"
        meta="How the business is doing: income over time, what's still owed, and progress toward your goals."
        actions={
          <ButtonLink href="/admin/entries" variant="outline" className="h-9 text-[13px]">
            Income list
          </ButtonLink>
        }
      />
      {entriesResult.error ? <FormMessage type="warning">{entriesResult.error}</FormMessage> : null}
      {entriesResult.demo ? <FormMessage type="info">Sample data (demo mode).</FormMessage> : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="All-time invoiced" value={euro(all.invoiced)} sub={`${euro(all.received)} received`} />
        <Kpi label={`${year} so far`} value={euro(yearTotals.invoiced)} sub={`On pace for ${euro(yearProjection(entries, year, today))}`} />
        <Kpi
          label={`This month · ${scopeLabel}`}
          value={euro(monthValue)}
          sub={monthGoal > 0 ? `Goal ${euro(monthGoal)} · month-end pace ${euro(monthEndProjection)}` : "No monthly goal set"}
          tone={monthGoal > 0 && monthValue >= monthGoal ? "good" : undefined}
        />
        <Kpi label="To receive" value={euro(all.due)} sub={`${all.dueCount} unpaid · ${euro(all.upcoming)} upcoming`} tone={all.due > 0 ? "warn" : undefined} />
      </div>

      <Section title="Income over time" description="Solid is received, hatched is still to be paid. Click a bar to see its entries.">
        <RevenueChart entries={entries} monthlyGoal={goals.scope === "all" && monthGoal > 0 ? monthGoal : undefined} />
      </Section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Section title="Outlook" description="Invoiced so far plus what active and proposed project budgets still allow.">
          <RevenueOutlook totals={all} potential={potential} due={due} upcoming={upcoming} />
        </Section>
        <Section title="Goals" description={`Tracking ${scopeLabel}.`}>
          <div className="space-y-3">
            <GoalRing label="This month" value={monthValue} goal={monthGoal} color="#eb6834" />
            <GoalRing
              label={`Year ${year}`}
              value={yearValue}
              goal={yearGoal}
              color="#1baf7a"
              caption={scopedYearJobs.length ? `${scopedYearJobs.length} jobs · avg ${euro(yearValue / scopedYearJobs.length)} · median ${euro(median(scopedYearJobs))}` : undefined}
            />
          </div>
        </Section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title={`Areas in ${year}`}>
          <div className="rounded-2xl border border-neutral-200 bg-white p-4">
            <Breakdown rows={areaRows} emptyText={`No income in ${year} yet.`} />
          </div>
        </Section>
        <Section title="Top clients" description="All time, by amount invoiced.">
          <div className="rounded-2xl border border-neutral-200 bg-white p-4">
            <Breakdown rows={clientRows} emptyText="No income linked to clients yet." />
          </div>
        </Section>
      </div>

      <details className="smooth-details group rounded-2xl border border-neutral-200 bg-white">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-2xl px-4 py-3 hover:bg-neutral-50 [&::-webkit-details-marker]:hidden">
          <span className="text-sm font-semibold text-neutral-900">Edit goals</span>
          <span className="text-xs tabular-nums text-neutral-500">
            {goals.monthlyDefault ? `${euro(goals.monthlyDefault)}/month` : "No monthly goal"} · {goals.annualDefault ? `${euro(goals.annualDefault)}/year` : "No annual goal"}
          </span>
        </summary>
        <div className="border-t border-neutral-100 p-4">
          <GoalsForm goals={goals} />
        </div>
      </details>
    </AppWorkspace>
  );
}
