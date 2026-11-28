-- Single project lifecycle, step 2 of 2.
--
-- The app now writes only `projects.status` (plus the *_at timestamps).
-- `pre_activation_status` and `activation_state` are kept as derived, read-only
-- legacy columns because RLS policies and SQL functions still read
-- `activation_state = 'activated'`. A trigger keeps them in sync.
--
-- Older code that still writes the legacy columns directly (for example the
-- proposal approval page on the `feature/proposal-activation` branch) keeps
-- working: when only the legacy columns change, `status` is moved to match.
--
-- A later migration can drop the legacy columns once policies and functions
-- read `status` / `activated_at` instead.

-- 1. Backfill so every row's status already reflects its furthest stage.
update public.projects
set activated_at = coalesce(activated_at, updated_at, now())
where activation_state = 'activated'
  and activated_at is null;

update public.projects
set status = 'proposal_approved'
where status in ('draft', 'proposal_sent')
  and (activation_state = 'proposal_approved' or pre_activation_status = 'proposal_approved');

update public.projects
set status = 'proposal_sent'
where status = 'draft'
  and pre_activation_status = 'proposal_sent';

-- 2. Status implied by the legacy columns (used when an older writer changes them).
create or replace function public.project_status_from_legacy(
  current_status public.project_status,
  legacy_activation public.activation_state,
  legacy_deal public.deal_status
)
returns public.project_status
language sql
immutable
as $$
  select case
    -- Operational and closed states are never overridden by pre-activation flags.
    when current_status in ('active', 'paused', 'complete', 'archived') then current_status
    when legacy_activation = 'activated' then 'active'::public.project_status
    when legacy_activation = 'payment_confirmed' or legacy_deal = 'payment_confirmed' then 'payment_confirmed'::public.project_status
    when legacy_activation = 'proposal_approved' or legacy_deal = 'proposal_approved' then 'proposal_approved'::public.project_status
    when legacy_deal = 'proposal_sent' then 'proposal_sent'::public.project_status
    else current_status
  end;
$$;

-- 3. Keep status, activated_at and the legacy columns consistent on every write.
create or replace function public.sync_project_lifecycle()
returns trigger
language plpgsql
as $$
declare
  legacy_changed boolean;
begin
  if tg_op = 'INSERT' then
    legacy_changed := new.activation_state <> 'internal_draft' or new.pre_activation_status <> 'draft';
  else
    legacy_changed := new.status is not distinct from old.status
      and (new.activation_state is distinct from old.activation_state
        or new.pre_activation_status is distinct from old.pre_activation_status);

    -- An older writer that moves status backwards while setting a later legacy stage
    -- (e.g. status 'draft' + activation_state 'proposal_approved') also counts.
    if not legacy_changed
      and new.status in ('draft', 'proposal_sent')
      and (new.activation_state is distinct from old.activation_state
        or new.pre_activation_status is distinct from old.pre_activation_status) then
      legacy_changed := true;
    end if;
  end if;

  if legacy_changed then
    new.status := public.project_status_from_legacy(new.status, new.activation_state, new.pre_activation_status);
  end if;

  if new.status = 'active' and new.activated_at is null then
    new.activated_at := now();
  end if;

  -- Archived rows keep their previous legacy values so a restore knows where they were.
  if new.status <> 'archived' then
    new.activation_state := case
      when new.activated_at is not null or new.status in ('active', 'paused', 'complete') then 'activated'::public.activation_state
      when new.status = 'payment_confirmed' then 'payment_confirmed'::public.activation_state
      when new.status = 'proposal_approved' then 'proposal_approved'::public.activation_state
      else 'internal_draft'::public.activation_state
    end;

    new.pre_activation_status := case
      when new.status = 'proposal_sent' then 'proposal_sent'::public.deal_status
      when new.status = 'proposal_approved' then 'proposal_approved'::public.deal_status
      when new.status = 'payment_confirmed' or new.activated_at is not null or new.status in ('active', 'paused', 'complete') then 'payment_confirmed'::public.deal_status
      else 'draft'::public.deal_status
    end;
  end if;

  return new;
end;
$$;

drop trigger if exists projects_sync_lifecycle on public.projects;
create trigger projects_sync_lifecycle
  before insert or update on public.projects
  for each row execute function public.sync_project_lifecycle();

comment on column public.projects.status is
  'Single source of truth for the project lifecycle: draft, proposal_sent, proposal_approved, payment_confirmed, active, paused, complete, archived.';
comment on column public.projects.activation_state is
  'Deprecated: derived from status/activated_at by projects_sync_lifecycle. Kept for RLS policies and SQL functions.';
comment on column public.projects.pre_activation_status is
  'Deprecated: derived from status by projects_sync_lifecycle.';
