-- Freelance income tracking (merged from the "Painel Freelance" dashboard).
--
-- * work_entries: one row per invoiced job / payment, optionally linked to a client
--   and a project. Team-only data: clients never see agency revenue.
-- * projects.budget: agreed budget, compared against linked entries.
-- * organizations.revenue_goals: monthly / annual targets with per-month/year overrides.
-- * clients.primary_contact_email becomes optional so past clients can be recorded
--   without portal access (activation still requires an email in the app).

alter table public.projects
  add column if not exists budget numeric(12, 2);

alter table public.projects
  drop constraint if exists projects_budget_non_negative;
alter table public.projects
  add constraint projects_budget_non_negative check (budget is null or budget >= 0);

alter table public.clients
  alter column primary_contact_email drop not null;

alter table public.organizations
  add column if not exists revenue_goals jsonb not null default jsonb_build_object(
    'monthlyDefault', 0,
    'annualDefault', 0,
    'monthlyOverrides', '{}'::jsonb,
    'annualOverrides', '{}'::jsonb
  );

create table if not exists public.work_entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  entry_date date not null,
  description text not null check (char_length(description) between 1 and 300),
  area text not null default 'outros'
    check (area in ('fotovideo', 'limpeza', 'arquitrafego', 'casa', 'outros', 'software')),
  amount numeric(12, 2) not null check (amount > 0),
  paid boolean not null default true,
  -- Id from an imported source (e.g. the Painel Freelance backup) so re-imports don't duplicate.
  external_ref text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, external_ref)
);

create index if not exists work_entries_org_date_idx on public.work_entries (organization_id, entry_date desc);
create index if not exists work_entries_client_idx on public.work_entries (client_id);
create index if not exists work_entries_project_idx on public.work_entries (project_id);

drop trigger if exists work_entries_set_updated_at on public.work_entries;
create trigger work_entries_set_updated_at
  before update on public.work_entries
  for each row execute function public.set_updated_at();

-- Linked client/project must belong to the same organization as the entry.
create or replace function public.check_work_entry_links()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.client_id is not null and not exists (
    select 1 from public.clients c where c.id = new.client_id and c.organization_id = new.organization_id
  ) then
    raise exception 'Client belongs to another organization.';
  end if;

  if new.project_id is not null and not exists (
    select 1 from public.projects p where p.id = new.project_id and p.organization_id = new.organization_id
  ) then
    raise exception 'Project belongs to another organization.';
  end if;

  return new;
end;
$$;

drop trigger if exists work_entries_check_links on public.work_entries;
create trigger work_entries_check_links
  before insert or update on public.work_entries
  for each row execute function public.check_work_entry_links();

alter table public.work_entries enable row level security;

drop policy if exists "team can manage work entries" on public.work_entries;
create policy "team can manage work entries" on public.work_entries
  for all
  using (public.is_organization_member(organization_id))
  with check (public.is_organization_member(organization_id));
