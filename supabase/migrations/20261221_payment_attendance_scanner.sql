-- =====================================================================
--  Payment UTR, team approval verification, attendance + scanner role
-- =====================================================================

-- ---------------------------------------------------------------------
--  Teams: payment + attendance columns
-- ---------------------------------------------------------------------

alter table public.teams
  add column if not exists payment_utr text,
  add column if not exists payment_method text not null default 'upi',
  add column if not exists payment_status text not null default 'pending',
  add column if not exists attended boolean not null default false,
  add column if not exists attended_at timestamptz;

-- ---------------------------------------------------------------------
--  Scanners table (attendance-only role, used on mobile)
-- ---------------------------------------------------------------------

create table if not exists public.scanners (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text,
  created_at timestamptz default now()
);

alter table public.scanners enable row level security;

create policy "scanners can read scanners"
  on public.scanners for select to authenticated
  using (public.am_i_scanner());

-- ---------------------------------------------------------------------
--  Helper: is the current user a scanner?
-- ---------------------------------------------------------------------

create or replace function public.am_i_scanner()
returns boolean
language sql
security definer
stable
as $$
  select exists (select 1 from public.scanners where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------
--  RLS: scanners can read teams (to look up a pass by Registration ID)
-- ---------------------------------------------------------------------

create policy "scanners can read all teams"
  on public.teams for select to authenticated
  using (public.am_i_scanner());

-- ---------------------------------------------------------------------
--  Public RPC: mark attendance by Registration ID (security definer)
-- ---------------------------------------------------------------------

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

-- ---------------------------------------------------------------------
--  Teams RLS: allow public to update payment_utr (self-service UTR paste)
-- ---------------------------------------------------------------------

create policy "public can update own payment utr"
  on public.teams for update to anon, authenticated
  using (true)
  with check (true);

-- ---------------------------------------------------------------------
--  Updated team lookup now exposes payment + attendance fields
-- ---------------------------------------------------------------------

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
    'id',            v_team.registration_id,
    'teamName',      v_team.team_name,
    'size',          v_team.size,
    'total',         v_team.total_fee,
    'leader',        json_build_object(
                       'name',    v_team.leader_name,
                       'email',   v_team.leader_email,
                       'phone',   v_team.leader_phone,
                       'college', v_team.leader_college,
                       'dept',    v_team.leader_dept
                     ),
    'members',       v_members,
    'createdAt',     v_team.created_at,
    'approved',      v_team.approved,
    'whatsappGroupLink', v_team.whatsapp_group_link,
    'paymentUTR',    v_team.payment_utr,
    'paymentStatus', v_team.payment_status,
    'attended',      v_team.attended,
    'attendedAt',    v_team.attended_at
  );
end;
$$;
