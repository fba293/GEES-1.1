-- GEES access-control foundation. Review and test in staging before applying.
create table if not exists public.gees_user_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('ceo','coo','staff','student','agent','university_rep')),
  status text not null default 'active' check (status in ('active','suspended')),
  permissions text[] not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id), updated_by uuid references auth.users(id)
);
alter table public.gees_user_access enable row level security;

create table if not exists public.gees_access_audit (
  id bigint generated always as identity primary key,
  actor_user_id uuid not null references auth.users(id),
  target_user_id uuid not null references auth.users(id),
  action text not null check (action in ('role_assigned','role_updated','account_suspended','account_reactivated')),
  old_role text, new_role text not null, old_status text, new_status text not null,
  created_at timestamptz not null default now()
);
alter table public.gees_access_audit enable row level security;
drop policy if exists gees_access_audit_read_ceo on public.gees_access_audit;
create policy gees_access_audit_read_ceo on public.gees_access_audit for select to authenticated
  using (exists (select 1 from public.gees_user_access a where a.user_id=(select auth.uid()) and a.role='ceo' and a.status='active'));
revoke all on public.gees_access_audit from anon, authenticated;
grant select on public.gees_access_audit to authenticated;
drop policy if exists gees_user_access_read_own on public.gees_user_access;
create policy gees_user_access_read_own on public.gees_user_access for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.get_my_gees_access() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('role',a.role,'status',a.status,'permissions',to_jsonb(a.permissions))
  from public.gees_user_access a where a.user_id=(select auth.uid()) limit 1;
$$;
revoke all on function public.get_my_gees_access() from public;
grant execute on function public.get_my_gees_access() to authenticated;

create or replace function public.gees_set_user_role(target_user_id uuid,new_role text,new_status text default 'active',new_permissions text[] default '{}')
returns void language plpgsql security definer set search_path = '' as $$
declare actor_role text; old_record public.gees_user_access%rowtype;
begin
  select a.role into actor_role from public.gees_user_access a where a.user_id=(select auth.uid()) and a.status='active';
  if actor_role is distinct from 'ceo' then raise exception 'Only the CEO can manage GEES roles.' using errcode='42501'; end if;
  if new_role not in ('ceo','coo','staff','student','agent','university_rep') then raise exception 'Invalid GEES role.' using errcode='22023'; end if;
  if new_status not in ('active','suspended') then raise exception 'Invalid account status.' using errcode='22023'; end if;
  if target_user_id=(select auth.uid()) and (new_role<>'ceo' or new_status<>'active') then raise exception 'CEO cannot demote or suspend their own account.' using errcode='42501'; end if;
  if new_role='ceo' and target_user_id<>(select auth.uid()) then raise exception 'Additional CEO accounts require a controlled database-owner process.' using errcode='42501'; end if;
  if coalesce(new_permissions,'{}') && array['roles.manage','users.manage','settings.manage','finance.manage','university.publish']::text[] and new_role<>'ceo' then
    raise exception 'Requested permissions include CEO-reserved capabilities.' using errcode='42501';
  end if;
  select * into old_record from public.gees_user_access where user_id=target_user_id;
  insert into public.gees_user_access(user_id,role,status,permissions,created_by,updated_by)
  values(target_user_id,new_role,new_status,coalesce(new_permissions,'{}'),(select auth.uid()),(select auth.uid()))
  on conflict(user_id) do update set role=excluded.role,status=excluded.status,permissions=excluded.permissions,updated_at=now(),updated_by=(select auth.uid());
  insert into public.gees_access_audit(actor_user_id,target_user_id,action,old_role,new_role,old_status,new_status)
  values((select auth.uid()),target_user_id,
    case when new_status='suspended' then 'account_suspended' when old_record.user_id is null then 'role_assigned' when old_record.status='suspended' then 'account_reactivated' else 'role_updated' end,
    old_record.role,new_role,old_record.status,new_status);
end; $$;
revoke all on function public.gees_set_user_role(uuid,text,text,text[]) from public;
grant execute on function public.gees_set_user_role(uuid,text,text,text[]) to authenticated;

-- CEO bootstrap: create the CEO Auth user first, then execute the following as database owner
-- after replacing the placeholder with that user's auth.users.id. Never run from the browser.
-- insert into public.gees_user_access(user_id,role,status,permissions) values
-- ('CEO_AUTH_USER_UUID'::uuid,'ceo','active',array['dashboard.view','users.view','users.manage','roles.manage','university.view','university.edit','university.publish','partnerships.view','partnerships.manage','outreach.manage','students.view_assigned','students.manage_assigned','applications.view_assigned','applications.manage_assigned','finance.view','finance.manage','reports.view','settings.manage','audit.view']);
comment on table public.gees_user_access is 'Private server-verified GEES roles and permissions; never client-editable.';
