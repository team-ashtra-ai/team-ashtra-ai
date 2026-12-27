-- Own weekly working hours. The existing school calendar still applies dated
-- exceptions, booking conflicts and notice periods. Never change a reservation.
begin;
create function public.ashtra_teacher_hours(p_action text,p_input jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 teacher uuid;
 window_id uuid;
 day_num int;
 starts time;
 ends time;
 result jsonb;
begin
 if actor is null or jsonb_typeof(p_input) is distinct from 'object'
   or length(p_input::text)>1024 or not exists(
     select from ashtra_private.members m where m.uid=actor and m.role='staff' and m.enabled
     and m.since_epoch<=coalesce((auth.jwt()->>'iat')::bigint,0) for share
   ) then raise insufficient_privilege; end if;
 if p_action in ('add','remove') then
   teacher:=(p_input->>'teacher')::uuid;
   -- Serialise concurrent edits with the school office and recheck the assignment.
   perform 1 from ashtra_school.teachers t join ashtra_school.teacher_accounts a on a.teacher_id=t.id
     where t.id=teacher and a.account=actor for update of t,a;
   if not found then raise insufficient_privilege; end if;
   if p_action='add' then
     if coalesce(p_input->>'weekday','') !~ '^[1-7]$'
       or coalesce(p_input->>'opens','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
       or coalesce(p_input->>'closes','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
     then raise invalid_parameter_value; end if;
     day_num:=(p_input->>'weekday')::int;
     starts:=(p_input->>'opens')::time;
     ends:=(p_input->>'closes')::time;
     if ends-starts<interval '1 hour'
        or (select count(*) from ashtra_school.teacher_weekly_availability where teacher_id=teacher)>=35
        or exists(select from ashtra_school.teacher_weekly_availability w
          where w.teacher_id=teacher and w.weekday=day_num and w.opens_at<ends and starts<w.closes_at)
     then raise invalid_parameter_value; end if;
     insert into ashtra_school.teacher_weekly_availability(teacher_id,weekday,opens_at,closes_at)
       values(teacher,day_num,starts,ends) returning id into window_id;
   else
     delete from ashtra_school.teacher_weekly_availability where teacher_id=teacher
       and id=(p_input->>'id')::uuid returning id into window_id;
     if not found then raise invalid_parameter_value; end if;
   end if;
   insert into ashtra_school.desk_events(actor,action,subject) values(actor,'hours_'||p_action,teacher);
 elsif p_action is distinct from 'list' then raise invalid_parameter_value;
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'name',t.display_name,'active',t.active,
   'zone',t.timezone,'weekly',coalesce((select jsonb_agg(jsonb_build_object('id',w.id,
     'weekday',w.weekday,'opens',to_char(w.opens_at,'HH24:MI'),'closes',to_char(w.closes_at,'HH24:MI'))
     order by w.weekday,w.opens_at) from ashtra_school.teacher_weekly_availability w
     where w.teacher_id=t.id),'[]')) order by t.display_name),'[]') into result
 from ashtra_school.teacher_accounts a join ashtra_school.teachers t on a.teacher_id=t.id
 where a.account=actor;
 return result;
end $$;
revoke all on function public.ashtra_teacher_hours(text,jsonb) from public,anon,service_role;
grant execute on function public.ashtra_teacher_hours(text,jsonb) to authenticated;
commit;
;
