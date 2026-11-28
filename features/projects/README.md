# Projects Feature

This folder owns project domain code: draft setup, activation state, project queries, project mutations, and project-specific validators.

Projects must preserve the pre-activation versus activated split. Draft records can exist internally before clients receive a portal. Activation happens only after the team confirms payment.

Do not put deliverable revision logic here. Revision loops belong in `features/deliverables`.

## Layout

- `actions/`: server actions, one file per area, sharing `actions/context.ts` (team/project access checks, `runAction`, notification events).
- `queries.ts` / `mappers.ts`: reads and row-to-domain mapping. Demo data is used when Supabase env vars are missing.
- `state.ts`: project state labels and the single derived lifecycle (`getProjectLifecycle`).
- `health.ts`: team-only health label with reasons. Never shown to clients.
- `activity.ts`: last-activity ordering and the team home "What's waiting" inbox.
- `responsibilities.ts`: owners and the one place that resolves responsibility presets for a template.
