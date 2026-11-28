# Finance (income and insights)

Freelance/agency income tracking, merged from the standalone "Painel Freelance" dashboard.

- `work_entries` (migration `202611280004`): one row per invoiced job. Optional client and project. Team-only (RLS: organization members).
- `projects.budget`, `projects.starts_on`/`ends_on`: the project budget panel compares linked entries against them on a dated strip.
- `organizations.revenue_goals`: monthly/annual goals with per-month/year overrides and a scope (all income or one area).

Definitions (kept from the panel): invoiced = every entry; received = paid entries; unpaid entries are "to receive" when their date has passed and "upcoming" when it's in the future.

- `metrics.ts`: pure calculations (totals, chart buckets, goals, projections, budget potential).
- `queries.ts` / `actions.ts`: reads and server actions. Demo data is used without Supabase.
- `constants.ts`: areas and their validated chart colors.

Pages: `/admin/insights` (charts, outlook, goals), `/admin/entries` (income list), plus budget panels on project pages and income on client pages.

Importing a Painel backup: `npm run import:freelance -- --backup <painel.json> --sorting <sorter-state.json> --org <slug>` prints a dry run; add `--apply` to write.
