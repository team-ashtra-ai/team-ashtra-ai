-- Queue one bilingual, approval-gated renewal notice when a paid package has
-- two or fewer credits remaining. Test-only packages stay non-sendable.
begin;
create function ashtra_school.queue_package_renewal_notice() returns trigger
language plpgsql security definer set search_path='' as $$
declare
 remaining integer; pack_order ashtra_school.package_orders; learner public.ashtra_leads;
 tutor ashtra_school.teachers; locale text; subject text; body text;
begin
 if new.kind<>'reserve' or new.delta<>-1 then return new; end if;
 select coalesce(sum(delta),0)::integer into remaining
 from ashtra_school.credit_events where purchase=new.purchase;
 if remaining>2 then return new; end if;
 select * into strict pack_order from ashtra_school.package_orders where id=new.purchase and paid_at is not null;
 select * into strict learner from public.ashtra_leads where id=pack_order.student;
 select * into strict tutor from ashtra_school.teachers where id=pack_order.teacher;
 locale:=case when coalesce(learner.data->'campus_profile'->>'language',learner.data->>'meeting-language')='pt-BR'
   then 'pt-BR' else 'en' end;
 if locale='pt-BR' then
   subject:='Seu pacote de aulas está acabando';
   body:='Olá, '||coalesce(learner.full_name,'')||E',\n\nSeu pacote tem '||remaining||
     case when remaining=1 then ' crédito de aula restante.' else ' créditos de aula restantes.' end||
     E'\n\nConfira seu saldo e as próximas aulas no Campus. Para consultar a renovação, fale com a escola.\nhttps://ash-tra.com/pt-br/campus/';
 else
   subject:='Your lesson package is running low';
   body:='Hello '||coalesce(learner.full_name,'')||E',\n\nYour package has '||remaining||
     case when remaining=1 then ' lesson credit remaining.' else ' lesson credits remaining.' end||
     E'\n\nReview your balance and upcoming lessons in Campus. Contact the school to ask about renewal.\nhttps://ash-tra.com/campus/';
 end if;
 insert into public.ashtra_messages(id,lead_id,idempotency_key,channel,category,recipient,template_key,status,payload)
 values(gen_random_uuid(),learner.id,'package-renewal:'||pack_order.id,'email','transactional',learner.email,
   'package_renewal','draft',jsonb_build_object('subject',subject,'text',body,'locale',locale,
     'test_only',pack_order.test_only,'school',tutor.school,'package_id',pack_order.id,
     'remaining_credits',remaining))
 on conflict(idempotency_key) do nothing;
 return new;
end $$;
revoke all on function ashtra_school.queue_package_renewal_notice() from public,anon,authenticated,service_role;
create trigger queue_package_renewal_notice after insert on ashtra_school.credit_events
for each row execute function ashtra_school.queue_package_renewal_notice();
commit;
