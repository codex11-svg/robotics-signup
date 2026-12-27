-- =====================================================================
--  Engineer Mode 2.0 — Supabase schema (synced with live migrations)
--  Organized by Elite Club • ECS, AIKTC
--
--  HOW TO USE:
--  1. Create a project at https://supabase.com
--  2. Open SQL Editor → New query → paste this whole file → Run
--  3. Create the admin & scanner users (see instructions at the bottom)
--  4. Copy the Project URL + anon key into your Vercel env vars
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

create table public.teams (
  id                  uuid primary key default gen_random_uuid(),
  registration_id     text unique not null,
  team_name           text not null,
  size                int  not null default 1 check (size between 1 and 4),
  total_fee           int  not null default 600,
  leader_name         text not null,
  leader_email        text not null,
  leader_phone        text not null,
  leader_college      text not null,
  leader_dept         text not null,
  approved            boolean not null default false,
  whatsapp_group_link text,
  payment_utr         text,
  payment_method      text not null default 'upi',
  payment_status      text not null default 'pending',
  attended            boolean not null default false,
  attended_at         timestamptz,
  attendance_log      jsonb not null default '{}'::jsonb,
  created_at          timestamptz default now()
);

create table public.members (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid not null references public.teams(id) on delete cascade,
  name       text not null,
  email      text not null,
  phone      text not null,
  created_at timestamptz default now()
);

create table public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text,
  created_at timestamptz default now()
);

create table public.scanners (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text,
  created_at timestamptz default now()
);

-- Indexes & uniqueness constraints
create index members_team_id_idx on public.members (team_id);
create unique index teams_team_name_lower_idx on public.teams (lower(team_name));
create unique index teams_leader_email_lower_idx on public.teams (lower(leader_email));
create unique index teams_leader_phone_idx on public.teams (leader_phone);

-- ---------------------------------------------------------------------
-- Role helpers (SECURITY DEFINER, authenticated only)
-- ---------------------------------------------------------------------

create or replace function public.am_i_admin()
returns boolean
language sql
security definer
stable
set search_path = pg_catalog, public, pg_temp
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

revoke all on function public.am_i_admin() from public, anon;
grant execute on function public.am_i_admin() to authenticated;

create or replace function public.am_i_scanner()
returns boolean
language sql
security definer
stable
set search_path = pg_catalog, public, pg_temp
as $$
  select exists (select 1 from public.scanners where user_id = auth.uid());
$$;

revoke all on function public.am_i_scanner() from public, anon;
grant execute on function public.am_i_scanner() to authenticated;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------

alter table public.teams    enable row level security;
alter table public.members  enable row level security;
alter table public.admins   enable row level security;
alter table public.scanners enable row level security;

-- Teams: public writes go strictly through SECURITY DEFINER RPCs
create policy "admins and scanners can read teams"
  on public.teams for select to authenticated
  using ((select public.am_i_admin()) or (select public.am_i_scanner()));

create policy "admins can insert teams"
  on public.teams for insert to authenticated
  with check ((select public.am_i_admin()));

create policy "admins can update teams"
  on public.teams for update to authenticated
  using ((select public.am_i_admin()))
  with check ((select public.am_i_admin()));

create policy "admins can delete teams"
  on public.teams for delete to authenticated
  using ((select public.am_i_admin()));

-- Members: public writes go strictly through SECURITY DEFINER RPCs
create policy "admins can read all members"
  on public.members for select to authenticated
  using ((select public.am_i_admin()));

create policy "admins can insert members"
  on public.members for insert to authenticated
  with check ((select public.am_i_admin()));

create policy "admins can update members"
  on public.members for update to authenticated
  using ((select public.am_i_admin()))
  with check ((select public.am_i_admin()));

create policy "admins can delete members"
  on public.members for delete to authenticated
  using ((select public.am_i_admin()));

-- Admins & scanners tables
create policy "admins can read admins"
  on public.admins for select to authenticated
  using ((select public.am_i_admin()));

create policy "scanners can read scanners"
  on public.scanners for select to authenticated
  using ((select public.am_i_scanner()));

-- ---------------------------------------------------------------------
-- API functions (SECURITY DEFINER with pinned search_path)
-- ---------------------------------------------------------------------

create or replace function public.register_team(
  p_registration_id text,
  p_team_name text,
  p_leader_name text,
  p_leader_email text,
  p_leader_phone text,
  p_leader_college text,
  p_leader_dept text,
  p_members jsonb
)
returns boolean
language plpgsql
security definer
volatile
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_team_id uuid;
  v_size integer;
begin
  if p_members is null or pg_catalog.jsonb_typeof(p_members) <> 'array' then
    raise exception using errcode = '22023', message = 'Members must be provided as a JSON array.';
  end if;

  v_size := pg_catalog.jsonb_array_length(p_members) + 1;
  if v_size > 4 then
    raise exception using errcode = '22023', message = 'A team can have at most 4 members.';
  end if;

  insert into public.teams (
    registration_id,
    team_name,
    size,
    total_fee,
    leader_name,
    leader_email,
    leader_phone,
    leader_college,
    leader_dept
  ) values (
    p_registration_id,
    btrim(p_team_name),
    v_size,
    600,
    btrim(p_leader_name),
    btrim(p_leader_email),
    btrim(p_leader_phone),
    btrim(p_leader_college),
    btrim(p_leader_dept)
  )
  returning id into v_team_id;

  if v_size > 1 then
    insert into public.members (team_id, name, email, phone)
    select v_team_id, btrim(m.name), btrim(m.email), btrim(m.phone)
    from pg_catalog.jsonb_to_recordset(p_members) as m(name text, email text, phone text);
  end if;

  return true;
end;
$$;

revoke all on function public.register_team(text, text, text, text, text, text, text, jsonb) from public;
grant execute on function public.register_team(text, text, text, text, text, text, text, jsonb) to anon, authenticated;

create or replace function public.get_team_by_registration_id(p_registration_id text)
returns json
language plpgsql
security definer
stable
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_team public.teams%rowtype;
  v_members json;
begin
  select * into v_team
  from public.teams
  where registration_id = p_registration_id;

  if not found then
    return null;
  end if;

  select coalesce(
    json_agg(json_build_object('name', name, 'email', email, 'phone', phone)
             order by created_at),
    '[]'::json
  ) into v_members
  from public.members
  where team_id = v_team.id;

  return json_build_object(
    'id',                v_team.registration_id,
    'teamName',          v_team.team_name,
    'size',              v_team.size,
    'total',             v_team.total_fee,
    'leader',            json_build_object(
                           'name',    v_team.leader_name,
                           'email',   v_team.leader_email,
                           'phone',   v_team.leader_phone,
                           'college', v_team.leader_college,
                           'dept',    v_team.leader_dept
                         ),
    'members',           v_members,
    'createdAt',         v_team.created_at,
    'approved',          v_team.approved,
    'whatsappGroupLink', v_team.whatsapp_group_link,
    'paymentUTR',        v_team.payment_utr,
    'paymentMethod',     v_team.payment_method,
    'paymentStatus',     v_team.payment_status,
    'attended',          v_team.attended,
    'attendedAt',        v_team.attended_at,
    'attendanceLog',     coalesce(v_team.attendance_log, '{}'::jsonb)
  );
end;
$$;

revoke all on function public.get_team_by_registration_id(text) from public;
grant execute on function public.get_team_by_registration_id(text) to anon, authenticated;

create or replace function public.set_payment_utr(
  p_registration_id text,
  p_utr text,
  p_method text default 'upi'
)
returns json
language plpgsql
security definer
volatile
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_team public.teams%rowtype;
  v_method text;
begin
  v_method := lower(coalesce(nullif(btrim(p_method), ''), 'upi'));
  if v_method not in ('upi', 'cash') then
    return json_build_object('ok', false, 'error', 'Invalid payment method.');
  end if;

  select * into v_team
  from public.teams
  where registration_id = p_registration_id
  for update;

  if not found then
    return json_build_object('ok', false, 'error', 'Team not found.');
  end if;

  if v_team.payment_status = 'verified' then
    return json_build_object('ok', false, 'error', 'Payment is already verified and cannot be modified.');
  end if;

  if nullif(btrim(p_utr), '') is not null and btrim(p_utr) !~ '^[0-9]{12}$' then
    return json_build_object('ok', false, 'error', 'UPI UTR must be exactly 12 digits.');
  end if;

  update public.teams
  set payment_utr    = nullif(btrim(p_utr), ''),
      payment_method = v_method,
      payment_status = 'pending'
  where id = v_team.id;

  return json_build_object('ok', true);
end;
$$;

revoke all on function public.set_payment_utr(text, text, text) from public;
grant execute on function public.set_payment_utr(text, text, text) to anon, authenticated;

create or replace function public.mark_session_attendance(
  p_registration_id text,
  p_slot text,
  p_present boolean default true
)
returns json
language plpgsql
security definer
volatile
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_team public.teams%rowtype;
  v_log jsonb;
  v_slot text := lower(btrim(coalesce(p_slot, '')));
  v_latest timestamptz;
begin
  if not (public.am_i_scanner() or public.am_i_admin()) then
    return json_build_object('ok', false, 'error', 'Not authorized.');
  end if;

  if v_slot not in ('d1_s1', 'd1_s2', 'd2_s1', 'd2_s2', 'd3_s1', 'd3_s2') then
    return json_build_object('ok', false, 'error', 'Invalid attendance session slot.');
  end if;

  select * into v_team
  from public.teams
  where registration_id = p_registration_id
  for update;

  if not found then
    return json_build_object('ok', false, 'error', 'Team not found.');
  end if;

  if not (v_team.approved = true and v_team.payment_status = 'verified') then
    return json_build_object(
      'ok', false,
      'error', 'Team is not fully approved yet. Admin must verify payment and approve the team first.'
    );
  end if;

  v_log := coalesce(v_team.attendance_log, '{}'::jsonb);
  if p_present then
    v_log := jsonb_set(v_log, array[v_slot], to_jsonb(now()::text), true);
  else
    v_log := v_log - v_slot;
  end if;

  select max((val #>> '{}')::timestamptz) into v_latest
  from jsonb_each(v_log) as t(k, val);

  update public.teams
  set attendance_log = v_log,
      attended       = (jsonb_object_length(v_log) > 0),
      attended_at    = v_latest
  where id = v_team.id;

  return json_build_object('ok', true, 'attendanceLog', v_log);
end;
$$;

revoke all on function public.mark_session_attendance(text, text, boolean) from public, anon;
grant execute on function public.mark_session_attendance(text, text, boolean) to authenticated;

create or replace function public.mark_attendance(p_registration_id text)
returns json
language plpgsql
security definer
volatile
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_team public.teams%rowtype;
begin
  if not (public.am_i_scanner() or public.am_i_admin()) then
    return json_build_object('ok', false, 'error', 'Not authorized.');
  end if;

  select * into v_team
  from public.teams
  where registration_id = p_registration_id
  for update;

  if not found then
    return json_build_object('ok', false, 'error', 'Team not found.');
  end if;

  if not (v_team.approved = true and v_team.payment_status = 'verified') then
    return json_build_object(
      'ok', false,
      'error', 'Team is not fully approved yet. Admin must verify payment and approve the team first.'
    );
  end if;

  update public.teams
  set attended    = true,
      attended_at = coalesce(attended_at, now())
  where id = v_team.id;

  return json_build_object('ok', true);
end;
$$;

revoke all on function public.mark_attendance(text) from public, anon;
grant execute on function public.mark_attendance(text) to authenticated;

create or replace function public.check_duplicate(
  p_email text,
  p_phone text,
  p_team_name text
)
returns json
language plpgsql
security definer
stable
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_id text;
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_phone text := btrim(coalesce(p_phone, ''));
  v_team_name text := lower(btrim(coalesce(p_team_name, '')));
begin
  select registration_id into v_id
  from public.teams
  where (v_email <> '' and lower(leader_email) = v_email)
     or (v_phone <> '' and leader_phone = v_phone)
     or (v_team_name <> '' and lower(team_name) = v_team_name)
  limit 1;
  if found then
    return json_build_object('duplicate', true, 'registration_id', v_id);
  end if;

  select t.registration_id into v_id
  from public.teams t
  join public.members m on m.team_id = t.id
  where (v_email <> '' and lower(m.email) = v_email)
     or (v_phone <> '' and m.phone = v_phone)
  limit 1;
  if found then
    return json_build_object('duplicate', true, 'registration_id', v_id);
  end if;

  return json_build_object('duplicate', false);
end;
$$;

revoke all on function public.check_duplicate(text, text, text) from public;
grant execute on function public.check_duplicate(text, text, text) to anon, authenticated;

create or replace function public.add_member_by_registration_id(
  p_registration_id text,
  p_name text,
  p_email text,
  p_phone text
)
returns json
language plpgsql
security definer
volatile
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_team public.teams%rowtype;
  v_size int;
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_phone text := btrim(coalesce(p_phone, ''));
begin
  select * into v_team
  from public.teams
  where registration_id = p_registration_id
  for update;

  if not found then
    return json_build_object('ok', false, 'error', 'Team not found.');
  end if;

  select count(*) into v_size from public.members where team_id = v_team.id;
  if v_size + 1 >= 4 then
    return json_build_object('ok', false, 'error', 'Team is full (4 members).');
  end if;

  if lower(v_team.leader_email) = v_email or v_team.leader_phone = v_phone then
    return json_build_object('ok', false, 'error', 'This person is already on your team.');
  end if;

  if exists (
    select 1 from public.members
    where team_id = v_team.id
      and (lower(email) = v_email or phone = v_phone)
  ) then
    return json_build_object('ok', false, 'error', 'This person is already on your team.');
  end if;

  if exists (
    select 1 from public.teams
    where lower(leader_email) = v_email or leader_phone = v_phone
  ) or exists (
    select 1 from public.members
    where lower(email) = v_email or phone = v_phone
  ) then
    return json_build_object('ok', false, 'error', 'This person already has a registration.');
  end if;

  insert into public.members (team_id, name, email, phone)
  values (v_team.id, btrim(p_name), btrim(p_email), v_phone);

  update public.teams
  set size = v_size + 2,
      total_fee = 600
  where id = v_team.id;

  return json_build_object('ok', true);
end;
$$;

revoke all on function public.add_member_by_registration_id(text, text, text, text) from public;
grant execute on function public.add_member_by_registration_id(text, text, text, text) to anon, authenticated;

-- =====================================================================
--  Live QR Rotation Config (synced across admin, scanner & attendee devices)
-- =====================================================================

create table if not exists public.workshop_qr_config (
  id                  smallint primary key default 1 check (id = 1),
  active_day_override smallint null check (active_day_override in (1, 2, 3)),
  day_nonces          jsonb not null default '{"1":1,"2":1,"3":1}'::jsonb,
  updated_at          timestamptz not null default now()
);

insert into public.workshop_qr_config (id, active_day_override, day_nonces)
values (1, null, '{"1":1,"2":1,"3":1}'::jsonb)
on conflict (id) do nothing;

alter table public.workshop_qr_config enable row level security;

drop policy if exists "workshop_qr_config_read" on public.workshop_qr_config;
create policy "workshop_qr_config_read"
  on public.workshop_qr_config for select
  to anon, authenticated
  using (true);

drop policy if exists "workshop_qr_config_admin_write" on public.workshop_qr_config;
create policy "workshop_qr_config_admin_write"
  on public.workshop_qr_config for all
  to authenticated
  using ((select public.am_i_admin()))
  with check ((select public.am_i_admin()));

do $$
begin
  alter publication supabase_realtime add table public.workshop_qr_config;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- =====================================================================
--  Live Registration Window / Hype Mode Config (synced across all devices)
-- =====================================================================

create table if not exists public.workshop_reg_window (
  id            smallint primary key default 1 check (id = 1),
  closed        boolean not null default false,
  headline      text not null default 'Registrations Opening Soon',
  subtext       text not null default 'Engineer Mode 2.0 seats drop shortly. Limited teams, take-home RC car kit, and IITB e-Yantra Lab Initiative Certificate — stay ready!',
  opens_at      text not null default '',
  community_url text not null default '',
  updated_at    timestamptz not null default now()
);

alter table public.workshop_reg_window
  add column if not exists community_url text not null default '';

insert into public.workshop_reg_window (id, closed)
values (1, false)
on conflict (id) do nothing;

alter table public.workshop_reg_window enable row level security;

drop policy if exists "workshop_reg_window_read" on public.workshop_reg_window;
create policy "workshop_reg_window_read"
  on public.workshop_reg_window for select
  to anon, authenticated
  using (true);

drop policy if exists "workshop_reg_window_admin_write" on public.workshop_reg_window;
create policy "workshop_reg_window_admin_write"
  on public.workshop_reg_window for all
  to authenticated
  using ((select public.am_i_admin()))
  with check ((select public.am_i_admin()));

do $$
begin
  alter publication supabase_realtime add table public.workshop_reg_window;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- =====================================================================
--  CREATE THE ADMIN & SCANNER USERS (run after the schema above)
-- =====================================================================
--  1. Supabase Dashboard → Authentication → Users → "Add user"
--  2. Copy each user's UUID and insert into public.admins / public.scanners.
--  3. Keep Authentication → Providers → Email → "Allow new users to sign up" OFF.
-- =====================================================================
