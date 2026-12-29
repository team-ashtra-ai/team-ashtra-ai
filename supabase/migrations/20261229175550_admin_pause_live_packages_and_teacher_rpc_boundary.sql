set local lock_timeout='4s';
-- Retain the existing privileges and staff checks behind an invoker entry point.
alter function public.ashtra_teacher_hours(text,jsonb) set schema ashtra_rpc_private;
create function public.ashtra_teacher_hours(p_action text,p_input jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select ashtra_rpc_private.ashtra_teacher_hours($1,$2)
$$;
revoke all on function public.ashtra_teacher_hours(text,jsonb) from public,anon,authenticated;
grant execute on function public.ashtra_teacher_hours(text,jsonb) to authenticated;

-- No activation path here. Bound Stripe sessions still require webhook processing.
do $patch$
declare
 desk text:=pg_get_functiondef('ashtra_rpc_private.school_desk(text,jsonb)'::regprocedure);
begin
 desk:=replace(desk,'if p_action=''overview'' then',$body$
 if p_action='pause_live_offers' then
   if admin is not true or p_input->'confirmed' is distinct from 'true'::jsonb then
     raise insufficient_privilege;
   end if;
   with stopped as (
     update ashtra_school.live_offers set enabled=false where enabled returning teacher
   )
   insert into ashtra_school.desk_events(actor,action,subject)
     select distinct actor,'pause_live_offers',teacher from stopped;
   return jsonb_build_object('enabled',(select count(*) from ashtra_school.live_offers where enabled));
 end if;
 if p_action='overview' then$body$);
 desk:=replace(desk,'''unassigned'',',$body$
       'liveEnabled',(select count(*) from ashtra_school.live_offers where enabled),
       'openSessions',(select count(*) from ashtra_school.package_orders
         where not test_only and session_id is not null and paid_at is null and closed_reason is null),
       'calendarJobs',(select coalesce(jsonb_object_agg(state,n),'{}') from
         (select state,count(*) n from ashtra_school.calendar_jobs group by state) cj),
       'unassigned',$body$);
 if position('pause_live_offers' in desk)=0 or position('calendarJobs' in desk)=0
 then raise exception 'Review current desk function'; end if;
 execute desk;
 if has_function_privilege('anon','ashtra_rpc_private.ashtra_teacher_hours(text,jsonb)','EXECUTE')
   or has_function_privilege('anon','public.ashtra_teacher_hours(text,jsonb)','EXECUTE')
   or not has_function_privilege('authenticated','public.ashtra_teacher_hours(text,jsonb)','EXECUTE')
 then raise exception 'Unexpected teacher access'; end if;
 begin
   perform public.ashtra_school_desk('pause_live_offers','{"confirmed":true}');
   raise exception 'Anonymous offer suspension permitted';
 exception when insufficient_privilege then null;
 end;
end $patch$;
