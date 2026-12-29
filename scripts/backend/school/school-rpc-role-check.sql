begin;
set local role anon;
select count(*) from public.ashtra_lesson_availability('english',null,7);
select public.ashtra_room_relay('invalid');
reset role;
set local role authenticated;
select count(*) from public.ashtra_lesson_availability('portuguese',null,7);
do $$ begin
 begin perform public.ashtra_campus_progress('{}'); raise exception 'Missing identity accepted';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
select count(*) from public.ashtra_lesson_availability('english',null,7);
reset role;
rollback;
