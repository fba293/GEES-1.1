# GEES University Partnership CRM — implementation notes

## Scope
This migration adds the private operational foundation for the university partnership pipeline. It is intentionally separate from the existing student-lead CRM.

## Tables
- `gees_universities`: global institution directory, including non-partners.
- `gees_university_contacts`: regional PICs and general contact channels.
- `gees_university_outreach`: first through eighth outreach attempts, timestamps, channel, outcome and next follow-up.
- `gees_university_meetings`: meeting schedule, PIC, minutes and next action.
- `gees_university_agreements`: agency agreement lifecycle and private document path.
- `gees_partnership_tasks`: internal assignments, due dates, priority and status.

## Security
All six tables have RLS enabled and no anonymous access. Reads require `partnerships.view`; writes require `partnerships.manage`. CEO qualifies by role. COO and staff must be explicitly granted the relevant permission through the CEO-controlled access function from the preceding migration. This is operational CRM data, not a public directory API.

## Important implementation boundaries
1. Do not put the Supabase secret key in Vite variables, source files, GitHub, or mobile apps.
2. Do not apply this migration until the prerequisite access-control migration is reviewed and tested in staging.
3. Do not import workbook rows directly into production tables. First build an import staging area with source workbook, worksheet, row, column, original cell value, formula, and review status.
4. Keep global directory status separate from partnership status. A university can be verified and not a GEES partner.
5. Outreach attempts are unique by university and sequence number (1–8); preserve dates and source values during import.
6. A public directory/publishing view must be designed separately with verification and approval gates. These tables are private by default.

## CEO dashboard metrics to derive from live data
- Total universities in directory.
- Universities contacted (at least one outreach row).
- Follow-ups due (next_follow_up_at <= now and no completed outcome).
- Meetings scheduled and held.
- Agreements under review and signed.
- Partnership status distribution.
- Outreach activity by week and by assigned staff (add an owner/assignee column before staff-level reporting is enabled).

## Not included yet
This is a schema foundation only. It does not implement dashboard UI, CRUD screens, public publishing, workbook import, or a live Supabase connection. Those follow after the migration is reviewed and the CEO/COO permission model is validated.
