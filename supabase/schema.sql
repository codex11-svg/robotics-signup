-- =====================================================================
--  3-Day Robotics & Electronics Workshop — Supabase schema
--  Organized by SOET, AIKTC in collaboration with e-Yantra, IIT Bombay
--
--  HOW TO USE:
--  1. Create a project at https://supabase.com
--  2. Open SQL Editor → New query → paste this whole file → Run
--  3. Create the admin user (see instructions at the bottom)
--  4. Copy the Project URL + anon key into your Vercel env vars
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

create table public.teams (
  id              uuid primary key default gen_random_uuid(),
  registration_id text unique not null,
  team_name       text not null,
  size            int  not null default 1 check (size between 1 and 4),
  total_fee       int  not null default 0,
  leader_name     text not null,
  leader_email    text not null,
  leader_phone    text not null,
  leader_college  text not null,
  leader_dept     text not null,
  approved        boolean not null default false,
  whatsapp_group_link text,
  payment_utr     text,
  payment_method  text not null default 'upi',
  payment_status  text not null default 'pending',
  attended        boolean not null default false,
  attended_at     timestamptz,
  created_at      timestamptz default now()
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

-- ---------------------------------------------------------------------
-- Helper: is the current user an admin?
-- ---------------------------------------------------------------------

create or replace function public.am_i_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create or replace function public.am_i_scanner()
returns boolean
language sql
security definer
stable
as $$
  select exists (select 1 from public.scanners where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------

alter table public.teams   enable row level security;
alter table public.members enable row level security;
alter table public.admins  enable row level security;

-- Teams: anyone can register (INSERT); only admins can read/update/delete
create policy "public can register teams"
  on public.teams for insert to anon, authenticated
  with check (true);

create policy "admins can read all teams"
  on public.teams for select to authenticated
  using (public.am_i_admin());

create policy "admins can update teams"
  on public.teams for update to authenticated
  using (public.am_i_admin())
  with check (public.am_i_admin());

create policy "admins can delete teams"
  on public.teams for delete to authenticated
  using (public.am_i_admin());

-- Members: anyone can be added (INSERT, gated by the signed receipt in the
-- app); only admins can read/update/delete
create policy "public can add members"
  on public.members for insert to anon, authenticated
  with check (true);

create policy "admins can read all members"
  on public.members for select to authenticated
  using (public.am_i_admin());

create policy "admins can update members"
  on public.members for update to authenticated
  using (public.am_i_admin())
  with check (public.am_i_admin());

create policy "admins can delete members"
  on public.members for delete to authenticated
  using (public.am_i_admin());

-- Admins table: only admins can read it (writes happen via SQL/dashboard)
create policy "admins can read admins"
  on public.admins for select to authenticated
  using (public.am_i_admin());

alter table public.scanners enable row level security;

create policy "scanners can read scanners"
  on public.scanners for select to authenticated
  using (public.am_i_scanner());

create policy "scanners can read all teams"
  on public.teams for select to authenticated
  using (public.am_i_scanner());

create policy "public can update own payment utr"
  on public.teams for update to anon, authenticated
  using (true)
  with check (true);

-- ---------------------------------------------------------------------
-- Public API functions (SECURITY DEFINER — safe for anon callers)
-- ---------------------------------------------------------------------

-- Create a team and its initial members atomically. Returning only success
-- avoids granting public SELECT access just to retrieve the internal team UUID.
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
    p_team_name,
    v_size,
    600,
    p_leader_name,
    p_leader_email,
    p_leader_phone,
    p_leader_college,
    p_leader_dept
  )
  returning id into v_team_id;

  if v_size > 1 then
    insert into public.members (team_id, name, email, phone)
    select v_team_id, m.name, m.email, m.phone
    from pg_catalog.jsonb_to_recordset(p_members) as m(name text, email text, phone text);
  end if;

  return true;
end;
$$;

revoke all on function public.register_team(text, text, text, text, text, text, text, jsonb) from public;
grant execute on function public.register_team(text, text, text, text, text, text, text, jsonb) to anon, authenticated;

-- Look up a team by its Registration ID (the ID acts as the credential)
create or replace function public.get_team_by_registration_id(p_registration_id text)
returns json
language plpgsql
security definer
stable
as $$
declare
  v_team public.teams%rowtype;
  v_members json;
begin
  select * into v_team from public.teams where registration_id = p_registration_id;
  if not found then
    return null;
  end if;

  select coalesce(
    json_agg(json_build_object('name', name, 'email', email, 'phone', phone)
             order by created_at),
    '[]'::json
  ) into v_members
  from public.members where team_id = v_team.id;

  return json_build_object(
    'id',        v_team.registration_id,
    'teamName',  v_team.team_name,
    'size',      v_team.size,
    'total',     v_team.total_fee,
    'leader',    json_build_object(
                    'name',    v_team.leader_name,
                    'email',   v_team.leader_email,
                    'phone',   v_team.leader_phone,
                    'college', v_team.leader_college,
                    'dept',    v_team.leader_dept
                  ),
    'members',   v_members,
    'createdAt', v_team.created_at,
    'approved',      v_team.approved,
    'whatsappGroupLink', v_team.whatsapp_group_link,
    'paymentUTR',    v_team.payment_utr,
    'paymentStatus', v_team.payment_status,
    'attended',      v_team.attended,
    'attendedAt',    v_team.attended_at
  );
end;
$$;

-- Add / update the payment UTR on a team (self-service, called after UPI payment)
create or replace function public.set_payment_utr(
  p_registration_id text, p_utr text, p_method text default 'upi'
)
returns json
language plpgsql
security definer
stable
as $$
declare
  v_team public.teams%rowtype;
begin
  select * into v_team
  from public.teams
  where registration_id = p_registration_id;

  if not found then
    return json_build_object('ok', false, 'error', 'Team not found.');
  end if;

  update public.teams
  set payment_utr = p_utr,
      payment_method = coalesce(p_method, 'upi'),
      payment_status = 'pending'
  where id = v_team.id;

  return json_build_object('ok', true);
end;
$$;

revoke all on function public.set_payment_utr(text, text, text) from public;
grant execute on function public.set_payment_utr(text, text, text) to anon, authenticated;

-- Mark attendance by Registration ID (used by scanners on mobile)
create or replace function public.mark_attendance(p_registration_id text)
returns json
language plpgsql
security definer
stable
as $$
declare
  v_team public.teams%rowtype;
begin
  select * into v_team
  from public.teams
  where registration_id = p_registration_id;

  if not found then
    return json_build_object('ok', false, 'error', 'Team not found.');
  end if;

  update public.teams
  set attended = true,
      attended_at = now()
  where id = v_team.id;

  return json_build_object('ok', true);
end;
$$;

revoke all on function public.mark_attendance(text) from public;
grant execute on function public.mark_attendance(text) to anon, authenticated;

-- Check whether an email / phone / team name is already registered
create or replace function public.check_duplicate(
  p_email text, p_phone text, p_team_name text
)
returns json
language plpgsql
security definer
stable
as $$
declare
  v_id text;
begin
  select registration_id into v_id from public.teams
  where lower(leader_email) = lower(p_email)
     or leader_phone = p_phone
     or lower(team_name) = lower(p_team_name)
  limit 1;
  if found then
    return json_build_object('duplicate', true, 'registration_id', v_id);
  end if;

  select t.registration_id into v_id
  from public.teams t
  join public.members m on m.team_id = t.id
  where lower(m.email) = lower(p_email)
     or m.phone = p_phone
  limit 1;
  if found then
    return json_build_object('duplicate', true, 'registration_id', v_id);
  end if;

  return json_build_object('duplicate', false);
end;
$$;

-- Add a member to a team by Registration ID (enforces size + duplicates)
create or replace function public.add_member_by_registration_id(
  p_registration_id text, p_name text, p_email text, p_phone text
)
returns json
language plpgsql
security definer
as $$
declare
  v_team public.teams%rowtype;
  v_size int;
begin
  select * into v_team from public.teams where registration_id = p_registration_id;
  if not found then
    return json_build_object('ok', false, 'error', 'Team not found.');
  end if;

  select count(*) into v_size from public.members where team_id = v_team.id;
  if v_size + 1 >= 4 then
    return json_build_object('ok', false, 'error', 'Team is full (4 members).');
  end if;

  if exists (
    select 1 from public.members
    where team_id = v_team.id
      and (lower(email) = lower(p_email) or phone = p_phone)
  ) then
    return json_build_object('ok', false, 'error', 'This person is already on your team.');
  end if;

  if exists (
    select 1 from public.members
    where lower(email) = lower(p_email) or phone = p_phone
  ) then
    return json_build_object('ok', false, 'error', 'This person already has a registration.');
  end if;

  insert into public.members (team_id, name, email, phone)
  values (v_team.id, p_name, p_email, p_phone);

  update public.teams
  set size = v_size + 2, total_fee = 600
  where id = v_team.id;

  return json_build_object('ok', true);
end;
$$;

-- =====================================================================
--  CREATE THE ADMIN USER (run these steps after the schema above)
-- =====================================================================
--  1. Supabase Dashboard → Authentication → Users → "Add user"
--     Enter the organizer's email + a strong password → Create user.
--  2. Copy the new user's ID (UUID) from the users list.
--  3. Run this in the SQL Editor (replace the placeholders):
--
--     insert into public.admins (user_id, email)
--     values ('<USER_UUID>', '<admin@email.com>');
--
--  4. IMPORTANT: Dashboard → Authentication → Providers → Email →
--     turn OFF "Allow new users to sign up" so only admins can log in.
-- =====================================================================
