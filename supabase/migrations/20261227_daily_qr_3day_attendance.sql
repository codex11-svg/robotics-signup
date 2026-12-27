-- =====================================================================
--  Migration: 3-Day Workshop Attendance (2 sessions/day) + Scanner Gate
--
--  • Adds attendance_log jsonb column to public.teams storing timestamps
--    for slots: d1_s1, d1_s2, d2_s1, d2_s2, d3_s1, d3_s2.
--  • Adds mark_session_attendance RPC enforcing:
--      1. Caller is admin or scanner.
--      2. Team is FULLY approved (approved = true AND payment_status = 'verified').
--      3. Slot key is one of the 6 valid workshop sessions.
--  • Updates get_team_by_registration_id to return attendanceLog.
--  • Updates mark_attendance to require approved + verified payment.
-- =====================================================================

alter table public.teams
  add column if not exists attendance_log jsonb not null default '{}'::jsonb;

-- RPC: mark or unmark a specific day/session attendance slot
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

-- Update legacy mark_attendance RPC to also enforce full approval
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

-- Update get_team_by_registration_id to return attendanceLog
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

-- Public read so attendee Team Passes and scanners stay in sync
drop policy if exists "workshop_qr_config_read" on public.workshop_qr_config;
create policy "workshop_qr_config_read"
  on public.workshop_qr_config for select
  to anon, authenticated
  using (true);

-- Admin-only write for rotating QR keys or overriding active workshop day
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


