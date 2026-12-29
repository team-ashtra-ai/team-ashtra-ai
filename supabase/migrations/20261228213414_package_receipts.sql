-- No sends on migration. Payment mail is independent of the Stripe webhook
-- transaction. Only a future approved rule can queue delivery automatically.
begin;
set local lock_timeout='4s';
insert into ashtra_school.mail_rules(kind) values('payment'),('refund');

create function ashtra_school.package_drafts() returns integer
language plpgsql security definer set search_path='' as $$
declare item record; locale text; label text; subject text; body text; n int:=0;
begin
 for item in
   select o.id,o.quantity,l.id as learner,l.email,l.data#>>'{campus_profile,language}' as lang,
    t.school,ev.kind,ev.cents
   from ashtra_school.package_orders o
   join public.ashtra_leads l on l.id=o.student join ashtra_school.teachers t on t.id=o.teacher
   join lateral (
     select 'payment' as kind,o.paid_at as created,o.unit_cents*o.quantity as cents
      where not ashtra_school.payment_review(o.session_id)
       and exists(select from ashtra_school.credit_events c where c.purchase=o.id and c.kind='grant' and c.delta=o.quantity)
     union all
     select 'refund',max(x.recorded),max(x.refunded)
      from ashtra_school.checkout_exceptions x where x.session_id=o.session_id and x.kind in ('refunded','partial_refund')
       having max(x.refunded)>0
   ) ev on true
   join ashtra_school.mail_rules r on r.kind=ev.kind
   where not o.test_only and o.campus_order and o.paid_at is not null and ev.created>=now()-interval '12 hours'
    and ev.created>=r.changed_at and l.consent_privacy and l.status<>'archived'
    and not exists(select from public.ashtra_messages msg where msg.idempotency_key=ev.kind||':'||o.id||':'||ev.cents)
   order by ev.created limit 75
 loop
   locale:=case when item.lang='pt-BR' then 'pt-BR' else 'en' end;
   label:='USD '||to_char(item.cents::numeric/100,'FM999999990.00');
   if locale='pt-BR' then
     label:=replace(label,'.',',');
     if item.kind='payment' then
       subject:='Seu pagamento foi confirmado';
       body:='Recebemos '||label||'. '||case when item.quantity=1 then 'Você tem uma aula para agendar.'
         else 'Adicionamos '||item.quantity||' créditos de aula ao seu Campus.' end||
         E'\n\nAbra a seção Créditos e escolha um horário. Confira o fuso horário antes de confirmar a aula.';
     else
       subject:='Atualização do seu reembolso';
       body:='A Stripe registrou um total de '||label||' em reembolsos para esta compra. O prazo para o lançamento depende do seu banco.'||
         E'\n\nA escola vai conferir o saldo de aulas. Se precisar de ajuda, responda a este e-mail.';
     end if;
     body:=body||E'\n\nPedido '||item.id||E'\n\nhttps://ash-tra.com/campus/?lang=pt';
   else
     if item.kind='payment' then
       subject:='Your payment is confirmed';
       body:='We received '||label||'. '||case when item.quantity=1 then 'You have one lesson to book.'
         else 'We added '||item.quantity||' lesson credits to your Campus account.' end||
         E'\n\nOpen Credits to choose a lesson time. Check the time zone before confirming your booking.';
     else
       subject:='An update on your refund';
       body:='Stripe has recorded a total of '||label||' in refunds for this purchase. Your bank determines when the refund appears.'||
         E'\n\nThe school will review your lesson balance. Reply to this email if you need help.';
     end if;
     body:=body||E'\n\nOrder '||item.id||E'\n\nhttps://ash-tra.com/campus/';
   end if;
   insert into public.ashtra_messages(lead_id,idempotency_key,channel,category,recipient,template_key,status,payload)
    values(item.learner,item.kind||':'||item.id||':'||item.cents,'email','transactional',item.email,
     'package_'||item.kind,'draft',jsonb_build_object('notice',item.kind,'locale',locale,'school',item.school,
       'test_only',false,'package_id',item.id,'cents',item.cents,'subject',subject,'text',body))
    on conflict(idempotency_key) do nothing;
   if found then n:=n+1; end if;
 end loop;
 return n;
end $$;
revoke all on function ashtra_school.package_drafts() from public,anon,authenticated,service_role;

create or replace function ashtra_school.current_notice(m public.ashtra_messages)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare
 r ashtra_school.lesson_reservations; k text:=m.payload->>'kind'; audience text:=m.payload->>'audience';
begin
 if m.channel<>'email' or m.category<>'transactional' or m.payload->'test_only' is distinct from 'false'::jsonb
    or m.provider_message_id is not null or m.created_at<now()-interval '12 hours'
    or exists(select from ashtra_private.suppressed s where s.address=lower(btrim(m.recipient)))
 then return false; end if;
 if m.template_key='lesson_confirmation' then
   select * into r from ashtra_school.lesson_reservations where lesson_id=(m.payload->>'school_lesson')::uuid;
   if not found or r.test_only is not false or r.revision is distinct from (m.payload->>'revision')::int
      or not exists(select from ashtra_school.lesson_jobs j where j.lesson=r.lesson_id and j.revision=r.revision
             and j.kind=k and j.state='draft' and j.due<=now()
             and (j.kind not in ('day','hour','ten') or j.due>=now()-interval '5 minutes'))
   then return false; end if;
   if exists(select from ashtra_school.calendar_jobs c where c.lesson=r.lesson_id
     and (c.revision<>r.revision or c.state<>'synced')) then return false; end if;
   if k='cancelled' then
     if r.cancelled_at is null then return false; end if;
   elsif r.status<>'confirmed' then return false;
   elsif k='feedback' then
     if not exists(select from ashtra_school.lesson_reports f where f.lesson=r.lesson_id and f.published_at is not null)
     then return false; end if;
   elsif r.starts_at<=now() or not exists(select from ashtra_school.invitations i
            where i.lesson=r.lesson_id and i.revision=r.revision and not i.closed)
   then return false;
   end if;
   if audience='teacher' then
     return k<>'feedback' and m.lead_id is null and m.recipient is not distinct from ashtra_school.teacher_mailbox(r.teacher_id);
   end if;
   if audience is distinct from 'learner' or r.student_id is distinct from m.lead_id then return false; end if;
 elsif m.template_key in ('package_payment','package_refund') then
   if m.template_key is distinct from 'package_'||(m.payload->>'notice')
    or not exists(select from ashtra_school.package_orders o
     where o.id=(m.payload->>'package_id')::uuid and o.student=m.lead_id and o.paid_at is not null
       and o.campus_order and not o.test_only and o.currency='USD' and
       ((m.template_key='package_payment' and not ashtra_school.payment_review(o.session_id)
          and (m.payload->>'cents')::int=o.quantity*o.unit_cents
          and exists(select from ashtra_school.credit_events c where c.purchase=o.id and c.kind='grant' and c.delta=o.quantity))
        or (m.template_key='package_refund' and (m.payload->>'cents')::int=(
           select max(x.refunded) from ashtra_school.checkout_exceptions x
            where x.session_id=o.session_id and x.kind in ('refunded','partial_refund')))))
   then return false; end if;
 elsif m.template_key='campus_welcome' then
   if m.payload->>'notice' is distinct from 'welcome' then return false; end if;
 else return false;
 end if;
 return exists(select from public.ashtra_leads l join ashtra_private.members a on a.learner=l.id
   join auth.users u on u.id=a.uid where l.id=m.lead_id and l.consent_privacy and l.status<>'archived'
   and m.recipient=l.email and m.recipient=lower(u.email) and a.enabled and a.role='learner'
   and u.email_confirmed_at is not null and u.deleted_at is null and coalesce(u.banned_until,now())<=now()
   and (m.template_key<>'campus_welcome' or l.data#>>'{campus_profile,updated_at}' is not null));
end $$;


create or replace function ashtra_school.notice_guard() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.status='sending' and new.payload ? 'notice' and new.template_key in ('campus_welcome','lesson_confirmation','package_payment','package_refund') then
   if not ashtra_school.current_notice(new) or not exists(select from ashtra_school.mail_dispatch d
     join ashtra_school.mail_rules r on d.kind=r.kind where d.message=new.id and
     (not d.automatic or (r.enabled and r.changed_at<=new.created_at)))
   then raise exception 'Inactive Campus notice'; end if;
 end if;
 return new;
end $$;
create or replace function ashtra_school.dispatch_notices() returns int
language plpgsql security definer set search_path='' as $$
declare mid uuid; ticket text; n int:=0;
begin
 if not pg_try_advisory_xact_lock(hashtextextended('campus-dispatch',0)) then return 0; end if;
 -- An invalid draft must not prevent a lesson reminder going out.
 begin
   perform ashtra_school.package_drafts();
 exception when others then raise warning 'Payment email queue needs review';
 end;
 for mid in select m.id from public.ashtra_messages m join ashtra_school.mail_rules r on r.kind=m.payload->>'notice'
   where r.enabled and m.created_at>=r.changed_at and m.created_at>now()-interval '12 hours'
    and m.template_key in ('campus_welcome','lesson_confirmation','package_payment','package_refund') and m.status='draft' and m.payload->'test_only'='false'::jsonb
    and ashtra_school.current_notice(m)
   order by m.created_at limit 75 for update of m skip locked
 loop
    perform ashtra_school.approve_notice(mid,true);
 end loop;
 for mid in select m.id from public.ashtra_messages m join ashtra_school.mail_dispatch d on m.id=d.message
   where m.status='approved' and d.next_at<=now()
   order by (d.kind in ('day','hour','ten')) desc,d.next_at limit 10
 loop
   ticket:=ashtra_school.issue_notice(mid);
   if ticket is not null then
     perform net.http_post(url:='https://girhytnjqizlklfpynkk.supabase.co/functions/v1/send-approved-email/scheduled',
       headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer notice_'||ticket),
       body:='{}'::jsonb,timeout_milliseconds:=30000);
     n:=n+1;
     if n=2 then exit; end if;
   end if;
 end loop;
 return n;
end $$;

commit;
