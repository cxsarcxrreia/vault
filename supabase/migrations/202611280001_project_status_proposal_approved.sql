-- Single project lifecycle, step 1 of 2.
-- `status` becomes the one source of truth for the project lifecycle:
--   draft -> proposal_sent -> proposal_approved -> payment_confirmed -> active (<-> paused) -> archived/complete
-- Adding the enum value lives in its own migration because a new enum value
-- can't be used in the same transaction that creates it.

alter type public.project_status add value if not exists 'proposal_approved' after 'proposal_sent';
