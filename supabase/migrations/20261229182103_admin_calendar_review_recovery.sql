set local lock_timeout='4s';
-- Reuse the existing worker and single-use grants. Never send an invitation from the desk.
do $migration$
declare
 desk text:=pg_get_functiondef('ashtra_rpc_private.school_desk(text,jsonb)'::regprocedure);
begin
 desk:=replace(desk,'if p_action=''pause_live_offers'' then',$body$
 if p_action='retry_calendar' then
   if admin is not true then raise insufficient_privilege; end if;
   if p_input->'confirmed' is distinct from 'true'::jsonb or target is null
      or p_input->>'operation' not in ('cancel','sync') or p_input->>'operation' is null
      or coalesce(p_input->>'revision','') !~ '^[0-9]{1,9}$'
     then raise invalid_parameter_value; end if;
   perform 1 from ashtra_school.lesson_reservations r
     where r.lesson_id=target and not r.test_only and r.revision=(p_input->>'revision')::int
       and ((p_input->>'operation'='cancel' and r.cancelled_at is not null)
         or (p_input->>'operation'='sync' and r.status='confirmed' and r.cancelled_at is null
           and r.starts_at>clock_timestamp()))
     for update;
   if not found then raise invalid_parameter_value; end if;
   update ashtra_school.calendar_jobs j set state='pending',attempts=0,issued=null,
     finished=null,ticket_digest=null,due=now()
    where j.lesson=target and j.revision=(p_input->>'revision')::int
      and j.state='review' and j.attempts>=6 and j.ticket_digest is null;
   if not found then raise invalid_parameter_value; end if;
   insert into ashtra_school.desk_events(actor,action,subject) values(actor,'retry_calendar',target);
   return jsonb_build_object('pending',true);
 end if;
 if p_action='pause_live_offers' then$body$);
 desk:=replace(desk,'''calendarJobs'',',$body$
       'calendarReview',(select coalesce(jsonb_agg(q order by q.starts_at),'[]') from (
        select r.lesson_id as id,r.starts_at,r.school,r.revision,j.attempts,
         case when r.cancelled_at is not null then 'cancel'
           when r.status='confirmed' and r.starts_at>now() then 'sync' else 'inspect' end as operation
        from ashtra_school.calendar_jobs j join ashtra_school.lesson_reservations r
         on j.lesson=r.lesson_id and j.revision=r.revision
        where j.state='review' and not r.test_only
        order by (r.cancelled_at is null and r.starts_at<=now()),r.starts_at limit 50
       ) q),
       'calendarJobs',$body$);
 if position('retry_calendar' in desk)=0 or position('calendarReview' in desk)=0
    or position('record_order_evidence' in desk)=0 then raise exception 'Check desk definition'; end if;
 execute desk;
 begin
   perform public.ashtra_school_desk('retry_calendar','{"confirmed":true}');
   raise exception 'Unexpected unauthenticated retry';
 exception when insufficient_privilege then null; end;
end $migration$;
