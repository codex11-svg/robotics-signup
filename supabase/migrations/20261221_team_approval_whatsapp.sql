alter table public.teams
  add column if not exists approved boolean not null default false,
  add column if not exists whatsapp_group_link text;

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
    'id', v_team.registration_id,
    'teamName', v_team.team_name,
    'size', v_team.size,
    'total', v_team.total_fee,
    'leader', json_build_object(
      'name', v_team.leader_name,
      'email', v_team.leader_email,
      'phone', v_team.leader_phone,
      'college', v_team.leader_college,
      'dept', v_team.leader_dept
    ),
    'members', v_members,
    'createdAt', v_team.created_at,
    'approved', v_team.approved,
    'whatsappGroupLink', v_team.whatsapp_group_link
  );
end;
$$;
