-- A supervised sandbox can be opened for one verified learner and teacher.
-- Operators issue this short-lived grant privately. No browser role can write it.
begin;
create table ashtra_school.checkout_rehearsals (
 account uuid primary key references auth.users(id) on delete cascade,
 teacher uuid not null references ashtra_school.teachers(id),
 opened_at timestamptz not null default now(), expires_at timestamptz not null,
 check (expires_at > opened_at and expires_at <= opened_at + interval '15 minutes')
);
alter table ashtra_school.checkout_rehearsals enable row level security;
revoke all on ashtra_school.checkout_rehearsals from public,anon,authenticated,service_role;

create function public.ashtra_checkout_rehearsal(p_order uuid default null)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce((
  select jsonb_build_object('teacher',w.teacher,'quantity',1,'expires',w.expires_at)
  from ashtra_school.checkout_rehearsals w
  join ashtra_private.members m on m.uid=w.account
  where w.account=auth.uid() and m.enabled and m.role='learner'
   and (auth.jwt()->>'iat')::bigint>=m.since_epoch and w.opened_at<=now() and w.expires_at>now()
   and ashtra_school.campus_purchase_allowed(m.learner,w.teacher)
   and (p_order is null or exists(select from ashtra_school.package_orders o where o.id=p_order
      and o.student=m.learner and o.teacher=w.teacher and o.paid_at is null and o.closed_reason is null
      and o.quantity=1 and o.unit_cents=2500 and o.currency='USD' and o.campus_order and o.test_only))
   and not exists(select from ashtra_school.package_orders p where p.student=m.learner
      and p.test_only and p.paid_at>=w.opened_at)
 ),'{}'::jsonb)
$$;
revoke all on function public.ashtra_checkout_rehearsal(uuid) from public,anon,service_role;
grant execute on function public.ashtra_checkout_rehearsal(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
