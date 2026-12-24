-- Harden RLS policies, unify fees to flat 600 INR per team, prevent verified-payment overwrite,
-- fix SECURITY DEFINER search_path, add missing FK & uniqueness indexes.

-- 1. Drop open direct INSERT policies (writes go through validated SECURITY DEFINER RPCs)
drop policy if exists "public can register teams" on public.teams;
drop policy if exists "public can add members" on public.members;

create policy "admins can insert teams"
  on public.teams for insert to authenticated
  with check ((select public.am_i_admin()));

create policy "admins can insert members"
  on public.members for insert to authenticated
  with check ((select public.am_i_admin()));

-- 2. Combine duplicate permissive SELECT policies on public.teams
drop policy if exists "admins can read all teams" on public.teams;
drop policy if exists "scanners can read all teams" on public.teams;

create policy "admins and scanners can read teams"
  on public.teams for select to authenticated
  using ((select public.am_i_admin()) or (select public.am_i_scanner()));

-- 3. Add missing FK index and uniqueness constraints (prevents duplicate race conditions)
create index if not exists members_team_id_idx
  on public.members (team_id);

create unique index if not exists teams_team_name_lower_idx
  on public.teams (lower(team_name));

create unique index if not exists teams_leader_email_lower_idx
  on public.teams (lower(leader_email));

create unique index if not exists teams_leader_phone_idx
  on public.teams (leader_phone);

-- 4. Pin search_path on all SECURITY DEFINER functions & restrict helper privileges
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

-- 5. Fix register_team: flat ₹600 fee per team of up to 4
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

-- 6. Harden get_team_by_registration_id with strict search_path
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
    'attendedAt',        v_team.attended_at
  );
end;
$$;

revoke all on function public.get_team_by_registration_id(text) from public;
grant execute on function public.get_team_by_registration_id(text) to anon, authenticated;

-- 7. Harden set_payment_utr: validate method & never downgrade verified payments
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

-- 8. Harden mark_attendance: allow scanners & admins, keep anon revoked
create or replace function public.mark_attendance(p_registration_id text)
returns json
language plpgsql
security definer
volatile
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if not (public.am_i_scanner() or public.am_i_admin()) then
    return json_build_object('ok', false, 'error', 'Not authorized.');
  end if;

  update public.teams
  set attended    = true,
      attended_at = coalesce(attended_at, now())
  where registration_id = p_registration_id;

  if not found then
    return json_build_object('ok', false, 'error', 'Team not found.');
  end if;

  return json_build_object('ok', true);
end;
$$;

revoke all on function public.mark_attendance(text) from public, anon;
grant execute on function public.mark_attendance(text) to authenticated;

-- 9. Harden check_duplicate with strict search_path & safe empty team name handling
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

-- 10. Harden add_member_by_registration_id: row lock, leader duplicate check, flat ₹600 fee, search_path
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
