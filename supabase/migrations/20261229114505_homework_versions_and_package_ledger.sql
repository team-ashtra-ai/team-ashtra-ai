begin;
-- Preserve each changed answer. Existing Campus clients keep writing lesson_reports.
set local lock_timeout='3s';
create table ashtra_school.homework_versions (
 lesson uuid not null references ashtra_school.lesson_reports(lesson) on delete cascade,
 version integer not null check(version>0),
 answer text not null check(length(btrim(answer)) between 1 and 8000),
 submitted_at timestamptz,
 feedback text check(length(btrim(feedback)) between 1 and 4000),
 reviewed_at timestamptz,
 reviewer uuid,
 primary key(lesson,version)
);
alter table ashtra_school.homework_versions enable row level security;
revoke all on ashtra_school.homework_versions from public,anon,authenticated;
create function ashtra_school.capture_homework() returns trigger
language plpgsql set search_path='' as $$
begin
 if nullif(btrim(new.submitted),'') is not null and
    (tg_op='INSERT' or old.submitted is distinct from new.submitted) then
   -- The parent report is already locked by the submitting transaction.
   insert into ashtra_school.homework_versions(lesson,version,answer,submitted_at)
    select new.lesson,coalesce(max(version),0)+1,new.submitted,clock_timestamp()
    from ashtra_school.homework_versions where lesson=new.lesson;
 end if;
 return new;
end $$;
revoke all on function ashtra_school.capture_homework() from public,anon,authenticated;
create trigger capture_homework after insert or update of submitted on ashtra_school.lesson_reports
 for each row execute function ashtra_school.capture_homework();
-- Do not invent a submission time for older answers.
insert into ashtra_school.homework_versions(lesson,version,answer)
 select lesson,1,submitted from ashtra_school.lesson_reports where nullif(btrim(submitted),'') is not null;

create function ashtra_rpc_private.homework_history(p_action text,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 target uuid:=(p_input->>'id')::uuid;
 tutor boolean;
 before_version integer:=(p_input->>'before')::integer;
 note text:=btrim(p_input->>'feedback');
begin
 if auth.uid() is null or jsonb_typeof(p_input) is distinct from 'object' or length(p_input::text)>32000
    or p_action is null or p_action not in ('history','review_answer') then raise insufficient_privilege; end if;
 select ashtra_school.teaches(r.teacher_id) into tutor
 from ashtra_school.lesson_reservations r join ashtra_school.lesson_reports f on f.lesson=r.lesson_id
 where r.lesson_id=target and r.status='confirmed' and f.outcome='completed'
 and f.published_at is not null and f.homework<>''
 and (ashtra_school.owns_lead(r.student_id) or ashtra_school.teaches(r.teacher_id));
 if not found then raise insufficient_privilege; end if;
 if p_action='review_answer' then
   if tutor is not true or jsonb_typeof(p_input->'feedback') is distinct from 'string'
      or length(note) not between 1 and 4000 then raise insufficient_privilege; end if;
   update ashtra_school.homework_versions set feedback=note,reviewed_at=clock_timestamp(),reviewer=auth.uid()
   where lesson=target and version=(p_input->>'version')::integer and feedback is null;
   if not found then raise exception 'Reload submission history'; end if;
   insert into ashtra_school.desk_events(id,actor,action,subject)
     values(gen_random_uuid(),auth.uid(),'review_answer',target);
   return '{"ok":true}';
 end if;
 return (select coalesce(jsonb_agg(to_jsonb(v) order by v.version desc),'[]') from (
    select version,answer,submitted_at,feedback,reviewed_at from ashtra_school.homework_versions
    where lesson=target and (before_version is null or version<before_version)
    order by version desc limit 5
 ) v);
end $$;
revoke all on function ashtra_rpc_private.homework_history(text,jsonb) from public,anon,authenticated;
grant execute on function ashtra_rpc_private.homework_history(text,jsonb) to authenticated;
-- Stage existing package sizes only. The draft identifier is not an approved terms version.
insert into ashtra_school.live_offers(teacher,quantity,unit_cents,terms_version,enabled)
 select t.id,q,t.rate_cents,'draft-20261229',false
 from ashtra_school.teachers t cross join unnest(array[1,5,10,15,20]) q
 where t.active and t.rate_currency='USD' and t.rate_cents=2500
 and t.school in ('english','portuguese')
 on conflict(teacher,quantity) do nothing;

create function ashtra_rpc_private.package_ledger(p_input jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare page_no int:=coalesce((p_input->>'page')::int,0);
begin
 if public.ashtra_school_is_admin() is not true or page_no not between 0 and 10000 then raise insufficient_privilege; end if;
 return jsonb_build_object(
  'offers',(select coalesce(jsonb_agg(jsonb_build_object('teacher',t.display_name,'school',t.school,
   'quantity',f.quantity,'total',f.quantity*f.unit_cents,'terms',f.terms_version,'enabled',f.enabled)
   order by t.school,t.display_name,f.quantity),'[]')
   from ashtra_school.live_offers f join ashtra_school.teachers t on t.id=f.teacher),
  'orders',(select coalesce(jsonb_agg(to_jsonb(v) order by v.created desc,v.id desc),'[]') from (
    select o.id,o.created,o.test_only,t.school,t.display_name,o.quantity,o.quantity*o.unit_cents total,
     o.paid_at,o.closed_reason,o.session_id is not null checkout,
     c.granted,c.balance,x.refunded,x.disputed,x.late_capture,
     (x.needs_review or c.granted<>case when o.paid_at is null then 0 else o.quantity end
       or c.balance<0 or c.balance>c.granted or (o.paid_at is not null and o.closed_reason is not null)) as review
    from (select * from ashtra_school.package_orders order by created desc,id desc limit 25 offset page_no*25) o
    join ashtra_school.teachers t on t.id=o.teacher
    cross join lateral (select coalesce(sum(delta) filter(where kind='grant'),0) granted,coalesce(sum(delta),0) balance
      from ashtra_school.credit_events where purchase=o.id) c
    cross join lateral (select coalesce(max(refunded),0) refunded,
      coalesce(bool_or(kind='disputed'),false) disputed,coalesce(bool_or(kind='late_capture'),false) late_capture,
      coalesce(bool_or(kind<>'failed'),false) needs_review
      from ashtra_school.checkout_exceptions where session_id=o.session_id) x
  ) v)
 );
end $$;
revoke all on function ashtra_rpc_private.package_ledger(jsonb) from public,anon,authenticated;
grant execute on function ashtra_rpc_private.package_ledger(jsonb) to authenticated;

CREATE OR REPLACE FUNCTION public.ashtra_school_desk(p_action text, p_input jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$
 select case when $1='package_ledger' then ashtra_rpc_private.package_ledger($2)
   when $1 in ('history','review_answer') then ashtra_rpc_private.homework_history($1,$2)
   when $1 in ('catalogue','campus_order','order_status','live_catalogue','live_order') then ashtra_rpc_private.campus_orders($1,$2)
   else ashtra_rpc_private.school_desk($1,$2) end
$function$
;
commit;
