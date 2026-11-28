-- Optional named person for a responsibility, e.g. "Drone pilot (João)" on an
-- External row or the specific client contact on a Shared row.
-- Existing RLS policies on responsibility_items already cover the new column.

alter table public.responsibility_items
  add column if not exists assignee_name text;

alter table public.responsibility_items
  drop constraint if exists responsibility_items_assignee_name_length;

alter table public.responsibility_items
  add constraint responsibility_items_assignee_name_length check (assignee_name is null or char_length(assignee_name) <= 120);
