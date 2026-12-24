alter table public.teams
  add column if not exists approved boolean not null default false,
  add column if not exists whatsapp_group_link text,
  add column if not exists payment_utr text,
  add column if not exists payment_method text not null default 'upi',
  add column if not exists payment_status text not null default 'pending',
  add column if not exists attended boolean not null default false,
  add column if not exists attended_at timestamptz;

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
    'paymentMethod', v_team.payment_method,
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
volatile
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_team public.teams%rowtype;
begin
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
  set payment_utr = p_utr,
      payment_method = coalesce(p_method, 'upi'),
      payment_status = 'pending'
  where id = v_team.id;

  return json_build_object('ok', true);
end;
$$;

revoke all on function public.set_payment_utr(text, text, text) from public;
grant execute on function public.set_payment_utr(text, text, text) to anon, authenticated;

-- Mark attendance by Registration ID (used by scanners/admins on mobile)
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
  where registration_id = p_registration_id;

  if not found then
    return json_build_object('ok', false, 'error', 'Team not found.');
  end if;

  update public.teams
  set attended = true,
      attended_at = coalesce(attended_at, now())
  where id = v_team.id;

  return json_build_object('ok', true);
end;
$$;

revoke all on function public.mark_attendance(text) from public, anon;
grant execute on function public.mark_attendance(text) to authenticated;

-- NOTE: Self-service payment UTR updates go strictly through set_payment_utr() RPC;
-- no public UPDATE RLS policy is granted on public.teams.
