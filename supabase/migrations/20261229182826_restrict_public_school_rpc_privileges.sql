set local lock_timeout='4s';
-- Keep the API signatures and role matrix. Privileged implementations stay outside public.
do $migration$
declare
 f record; roles text; params text; body text; n int:=0;
begin
 if has_schema_privilege('anon','ashtra_rpc_private','CREATE') or
    has_schema_privilege('authenticated','ashtra_rpc_private','CREATE')
 then raise exception 'Unexpected private schema permissions'; end if;
 if not has_schema_privilege('service_role','ashtra_rpc_private','usage') then
   if exists(select from pg_proc where pronamespace='ashtra_rpc_private'::regnamespace
        and has_function_privilege('service_role',oid,'execute'))
      or exists(select from pg_class where relnamespace='ashtra_rpc_private'::regnamespace)
   then raise exception 'Review service privileges'; end if;
   grant usage on schema ashtra_rpc_private to service_role;
 end if;
 -- An earlier schedule implementation remains in the private schema. Retire its grants.
 if to_regprocedure('ashtra_rpc_private.ashtra_lesson_availability(text,date,integer)') is not null then
   revoke execute on function ashtra_rpc_private.ashtra_lesson_availability(text,date,integer) from public,anon,authenticated,service_role;
   alter function ashtra_rpc_private.ashtra_lesson_availability(text,date,integer) rename to retired_lesson_availability;
 end if;
 for f in select p.oid,p.proname,p.pronargs,p.provolatile,p.proretset,p.prosecdef,
   pg_get_function_arguments(p.oid) args, pg_get_function_result(p.oid) result_type,
   oidvectortypes(p.proargtypes) types
   from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in (
    'ashtra_lesson_availability','ashtra_invite_teacher','ashtra_notice_settings',
    'ashtra_campus_profile','ashtra_campus_progress','ashtra_link_invited_teacher',
    'ashtra_checkout_rehearsal','ashtra_room_relay','ashtra_room_activity',
    'ashtra_join_campus','ashtra_purchase_check')
 loop
   n:=n+1;
   if not f.prosecdef then raise exception 'Review %',f.proname; end if;
   select string_agg(quote_ident(role_name),',') into roles
    from unnest(array['anon','authenticated','service_role']) role_name
    where has_function_privilege(role_name,f.oid,'execute');
   if roles is null then raise exception 'Missing role'; end if;
   select string_agg('$'||i,',' order by i) into params from generate_series(1,f.pronargs) i;
   execute format('alter function public.%I(%s) set schema ashtra_rpc_private',f.proname,f.types);
   body:=format('select %sashtra_rpc_private.%I(%s)',case when f.proretset then '* from ' else '' end,f.proname,params);
   execute format('create function public.%I(%s) returns %s language sql %s security invoker set search_path='''' as %L',
     f.proname,f.args,f.result_type,case when f.provolatile='s' then 'stable' else 'volatile' end,body);
   execute format('revoke all on function public.%I(%s) from public,anon,authenticated,service_role',f.proname,f.types);
   execute format('grant execute on function public.%I(%s) to %s',f.proname,f.types,roles);
   if exists(select from unnest(array['anon','authenticated','service_role']) r where
       has_function_privilege(r,f.oid,'execute') is distinct from
       has_function_privilege(r,format('public.%I(%s)',f.proname,f.types),'execute'))
   then raise exception 'RPC access drift'; end if;
 end loop;
 if n<>11 then raise exception 'Unexpected function count %',n; end if;
end $migration$;
notify pgrst,'reload schema';
