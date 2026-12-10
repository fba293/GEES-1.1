# GEES Authentication and Access Control

## Added in this phase
- Supabase Auth session provider with password sign-in, student-only self-registration, sign-out and session refresh.
- Server role resolution through the get_my_gees_access() database function.
- Private access registry with RLS enabled and no client write policy.
- CEO-only role assignment through gees_set_user_role().

## Authority model
- CEO: ultimate authority; only role allowed to assign or change GEES roles.
- COO: delegated operational authority; cannot grant roles, change permissions or elevate accounts.
- Staff: limited operational access, assigned by CEO.
- Student, Agent and University Representative: separate portal access, provisioned or approved by GEES.

Browser permission helpers are only for rendering UI. PostgreSQL RLS and trusted server functions must enforce every protected read/write. Never trust a role from user metadata, local storage, a URL or a client-side selector.

## Bootstrap
Apply the migration in a staging project after review. Create the CEO Auth account, then run the documented bootstrap INSERT as the database owner using that Auth user's UUID. Never expose a service-role/secret key in frontend code.

## Integration boundary
This phase does not yet switch the existing login screen, CRM, student portal or agent portal to authenticated data. The current CRM contains mock leads and hard-coded KPI figures. Do not treat it as production-secure or real operational data. Before routing users into those screens, add authenticated login forms and route guards, then migrate each data table with explicit RLS policies and tests.

## Required tests
- Anonymous users cannot read gees_user_access.
- Authenticated users can read only their own access record.
- Student, agent, staff and COO cannot call gees_set_user_role successfully.
- CEO can assign staff and delegate COO operational access, but cannot remove their own CEO role.
- Suspended users receive no application access.
- All CRM, student, application, contract and source tables have RLS enabled and deny-by-default policies.
