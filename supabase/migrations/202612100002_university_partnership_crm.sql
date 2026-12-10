-- GEES University Partnership CRM foundation
-- Depends on 202612100001_gees_access_control.sql.
-- Review in staging before applying. No data is imported by this migration.

create extension if not exists pgcrypto;

create or replace function public.gees_has_permission(required_permission text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.gees_user_access a
    where a.user_id = (select auth.uid())
      and a.status = 'active'
      and (
        a.role = 'ceo'
        or (a.role = 'coo' and required_permission = any(a.permissions))
        or (a.role = 'staff' and required_permission = any(a.permissions))
      )
  );
$$;
revoke all on function public.gees_has_permission(text) from public;
grant execute on function public.gees_has_permission(text) to authenticated;

create table if not exists public.gees_universities (
  id uuid primary key default gen_random_uuid(),
  legal_name text not null,
  display_name text,
  country_code char(2),
  country_name text,
  website_url text,
  global_directory_status text not null default 'unverified'
    check (global_directory_status in ('unverified','verified','inactive')),
  partnership_status text not null default 'not_contacted'
    check (partnership_status in ('not_contacted','researching','contacted','in_discussion','meeting_scheduled','agreement_review','partner','declined','inactive')),
  is_gees_partner boolean not null default false,
  source_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id)
);
create index if not exists gees_universities_country_idx on public.gees_universities(country_code);
create index if not exists gees_universities_partnership_status_idx on public.gees_universities(partnership_status);
create unique index if not exists gees_universities_name_country_uq
  on public.gees_universities (lower(regexp_replace(legal_name, '\\s+', ' ', 'g')), coalesce(country_code, ''))
  where global_directory_status <> 'inactive';

create table if not exists public.gees_university_contacts (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.gees_universities(id) on delete restrict,
  full_name text,
  job_title text,
  region_or_territory text,
  email text,
  whatsapp_phone text,
  general_email text,
  is_primary boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id)
);
create index if not exists gees_university_contacts_university_idx on public.gees_university_contacts(university_id);

create table if not exists public.gees_university_outreach (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.gees_universities(id) on delete restrict,
  contact_id uuid references public.gees_university_contacts(id) on delete set null,
  outreach_number smallint not null check (outreach_number between 1 and 8),
  sent_at timestamptz not null,
  channel text not null default 'email' check (channel in ('email','whatsapp','phone','linkedin','other')),
  subject text,
  summary text,
  next_follow_up_at timestamptz,
  outcome text,
  recorded_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (university_id, outreach_number)
);
create index if not exists gees_university_outreach_due_idx on public.gees_university_outreach(next_follow_up_at) where next_follow_up_at is not null;

create table if not exists public.gees_university_meetings (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.gees_universities(id) on delete restrict,
  contact_id uuid references public.gees_university_contacts(id) on delete set null,
  scheduled_at timestamptz not null,
  meeting_type text not null default 'introductory',
  location_or_link text,
  agenda text,
  minutes text,
  outcome text,
  next_action text,
  recorded_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists gees_university_meetings_date_idx on public.gees_university_meetings(scheduled_at);

create table if not exists public.gees_university_agreements (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.gees_universities(id) on delete restrict,
  agreement_type text not null default 'agency',
  status text not null default 'not_started'
    check (status in ('not_started','requested','received','under_review','signed','expired','rejected')),
  requested_at date,
  received_at date,
  signed_at date,
  effective_from date,
  effective_to date,
  document_storage_path text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id)
);

create table if not exists public.gees_partnership_tasks (
  id uuid primary key default gen_random_uuid(),
  university_id uuid references public.gees_universities(id) on delete restrict,
  title text not null,
  description text,
  assigned_to uuid references auth.users(id),
  due_at timestamptz,
  status text not null default 'open' check (status in ('open','in_progress','blocked','completed','cancelled')),
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists gees_partnership_tasks_assignee_idx on public.gees_partnership_tasks(assigned_to, status, due_at);

-- All partnership records are private. Reads require partnerships.view.
-- Writes require partnerships.manage; CEO always qualifies. No anonymous policies.
do $$
declare t text;
begin
  foreach t in array array[
    'gees_universities','gees_university_contacts','gees_university_outreach',
    'gees_university_meetings','gees_university_agreements','gees_partnership_tasks'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.gees_has_permission(''partnerships.view''))', t || '_read', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.gees_has_permission(''partnerships.manage''))', t || '_insert', t);
    execute format('drop policy if exists %I on public.%I', t || '_update', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.gees_has_permission(''partnerships.manage'')) with check (public.gees_has_permission(''partnerships.manage''))', t || '_update', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.gees_has_permission(''partnerships.manage''))', t || '_delete', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Public university directory must be implemented as a separate, approved view
-- in a later publishing migration. These operational tables are never public.
comment on table public.gees_universities is 'Global university directory master; includes institutions with no GEES partnership.';
comment on table public.gees_university_outreach is 'One row per numbered outreach attempt; outreach_number is limited to 1..8.';
comment on table public.gees_university_agreements is 'Private agreement metadata. Store documents only in a private Supabase Storage bucket.';
comment on table public.gees_partnership_tasks is 'Internal task ownership and due dates for the partnership pipeline.';
