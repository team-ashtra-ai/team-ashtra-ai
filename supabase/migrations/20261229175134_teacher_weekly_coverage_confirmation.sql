-- Acknowledgement is personal and specific to the displayed weekly schedule.
-- Existing lessons and dated exceptions remain effective. No automatic consent.
create table ashtra_school.hours_confirmations (
 teacher_id uuid not null, actor uuid not null, revision text not null,
 snapshot jsonb not null, confirmed_at timestamptz not null default clock_timestamp(),
 primary key(teacher_id, actor, revision)
);
alter table ashtra_school.hours_confirmations enable row level security;
revoke all on ashtra_school.hours_confirmations from public, anon, authenticated;

create function ashtra_school.hours_snapshot(p_teacher uuid)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('school',t.school,'zone',t.timezone,'linked',extract(epoch from a.granted_at),
   'active',t.active,'statement',1,
   'programmes',array(select programme_key from ashtra_school.teacher_programmes
     where teacher_id=t.id order by programme_key),
   'windows',array(select jsonb_build_array(id,weekday,opens_at,closes_at)
     from ashtra_school.teacher_weekly_availability where teacher_id=t.id order by id))
 from ashtra_school.teachers t join ashtra_school.teacher_accounts a on a.teacher_id=t.id
 where t.id=p_teacher
$$;
create function ashtra_school.hours_status(p_teacher uuid,p_actor uuid)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('revision',md5(s::text),'programmes',s->'programmes','school',s->'school',
  'confirmedAt',(select confirmed_at from ashtra_school.hours_confirmations
   where teacher_id=p_teacher and actor=p_actor and revision=md5(s::text) and snapshot=s))
 from (select ashtra_school.hours_snapshot(p_teacher) s) q
$$;
revoke all on function ashtra_school.hours_snapshot(uuid),ashtra_school.hours_status(uuid,uuid) from public,anon,authenticated;

do $patch$
declare
 hours text:=pg_get_functiondef('public.ashtra_teacher_hours(text,jsonb)'::regprocedure);
 desk text:=pg_get_functiondef('ashtra_rpc_private.school_desk(text,jsonb)'::regprocedure);
begin
 hours:=replace(hours,'if p_action in (''add'',''remove'')','if p_action in (''add'',''remove'',''confirm'')');
 hours:=replace(hours,'if p_action=''add'' then',$body$
   if p_action='confirm' then
     result:=ashtra_school.hours_snapshot(teacher);
     if (p_input->'accepted') is distinct from 'true'::jsonb
       or (p_input->>'revision') is distinct from md5(result::text)
       or result->>'active' is distinct from 'true'
       or jsonb_array_length(result->'windows')=0 or jsonb_array_length(result->'programmes')=0
     then raise invalid_parameter_value; end if;
     insert into ashtra_school.hours_confirmations(teacher_id,actor,revision,snapshot)
       values(teacher,actor,md5(result::text),result) on conflict do nothing;
     if found then
       insert into ashtra_school.desk_events(actor,action,subject) values(actor,'hours_confirm',teacher);
     end if;
     return ashtra_school.hours_status(teacher,actor);
   elsif p_action='add' then$body$);
 hours:=replace(hours,'''zone'',t.timezone,''weekly''','''coverage'',ashtra_school.hours_status(t.id,actor),''zone'',t.timezone,''weekly''');
 desk:=replace(desk,'''assigned'',ta.account is not null','''coverage'',ashtra_school.hours_status(t.id,ta.account),''assigned'',ta.account is not null');
 if position('''remove'',''confirm''' in hours)=0 or position('hours_confirmations' in hours)=0
   or position('hours_status(t.id,actor)' in hours)=0 or position('hours_status(t.id,ta.account)' in desk)=0
 then raise exception 'Review current teacher and administration functions'; end if;
 execute hours;
 execute desk;
 if has_table_privilege('authenticated','ashtra_school.hours_confirmations','INSERT')
    or has_function_privilege('anon','public.ashtra_teacher_hours(text,jsonb)','EXECUTE')
 then raise exception 'Unsafe acknowledgement grants'; end if;
 begin
   perform public.ashtra_teacher_hours('confirm','{"accepted":true}');
   raise exception 'Unexpected unauthenticated acknowledgement';
 exception when insufficient_privilege then null;
 end;
end $patch$;
