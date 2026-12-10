# GEES Supabase Integration Plan

## Current implementation boundary

The existing React/Vite application remains the presentation layer. Its existing university/course explorers, portals, navigation and styling are to be preserved while data access is migrated incrementally from mock data to Supabase.

This branch adds only the browser-client foundation. It does not connect production screens, create database tables, migrate data, or change authentication behavior.

## Environment variables

Set these in the deployment environment and in a local, git-ignored `.env.local` file:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

The publishable key is intended for browser use and is safe only when every exposed table/view is protected by correctly tested Row Level Security (RLS).

**Never** put a Supabase secret key or legacy service-role key in a `VITE_*` variable, frontend source, GitHub, or a browser bundle. Keep privileged keys exclusively in trusted server-side secret storage. Any previously exposed secret must be rotated before it is used.

## Required deployment gates

1. Review and apply database migrations only after the schema has been checked against the current application and source workbooks.
2. Enable and verify RLS on every exposed table. Default to deny.
3. Public users may read only explicitly approved, published university/course views and fields.
4. Student records, applications, contacts, outreach, contracts, internal notes, source files and import lineage must remain private.
5. Enforce role and record permissions in Postgres policies/server-side functions, never from a client-selected role or hidden UI control.
6. CEO is the highest application authority. COO receives explicitly delegated operational permissions; neither role should be inferred from a signup form.
7. Add audit history for sensitive changes and publication approvals.
8. Test policies with anonymous, student, agent, staff, COO and CEO accounts before connecting production screens.

## Planned migration sequence

- Phase 1: secure Supabase client and environment configuration (this branch).
- Phase 2: authentication/session provider and server-verified GEES role resolution.
- Phase 3: database migrations, RLS policies, audit/version triggers and storage policies.
- Phase 4: university, campus, course, fee and source-lineage repositories.
- Phase 5: university partnership outreach CRM and CEO dashboards.
- Phase 6: student/agent workflows and approved public views.
- Phase 7: import, reconciliation, QA and staged production cutover.

## Current status

No database changes have been run. No production user interface has been switched to Supabase. Existing mock data remains the current application data source until each feature is migrated and verified.
