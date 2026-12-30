-- Run only against the network-isolated restored backup via psql -X.
-- Read-only aggregate output: no student data, no writes. Not a migration.
\set ON_ERROR_STOP on
BEGIN READ ONLY;
SET LOCAL statement_timeout = '60s';
-- Normalize catalogue expression deparsing across hosted and restored connections.
SET LOCAL search_path TO pg_catalog;
WITH schemas AS (SELECT unnest(ARRAY['public','auth','storage','ashtra_private','ashtra_school','ashtra_rpc_private']) AS n),
pol AS (SELECT count(*) AS n,md5(coalesce(string_agg(row(schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check)::text,E'\n' ORDER BY schemaname,tablename,policyname),'')) AS digest FROM pg_policies WHERE schemaname IN (SELECT n FROM schemas)),
rls AS (SELECT count(*) AS n, count(*) FILTER (WHERE c.relrowsecurity) AS enabled, md5(coalesce(string_agg(row(n.nspname,c.relname,c.relrowsecurity,c.relforcerowsecurity)::text,E'\n' ORDER BY n.nspname,c.relname),'')) AS digest FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind IN ('r','p') AND n.nspname IN (SELECT n FROM schemas)),
counts AS (SELECT (SELECT count(*) FROM auth.users) auth_users,(SELECT count(*) FROM ashtra_private.members) members,(SELECT count(*) FROM ashtra_school.teachers) teachers,(SELECT count(*) FROM ashtra_school.teacher_accounts) teacher_accounts,(SELECT count(*) FROM ashtra_school.hours_confirmations) confirmations,(SELECT count(*) FROM ashtra_school.live_offers) offers,(SELECT count(*) FROM ashtra_school.package_orders) package_orders,(SELECT count(*) FROM storage.objects) storage_objects)
SELECT to_jsonb(counts) AS record_counts,to_jsonb(pol) AS policies,to_jsonb(rls) AS row_security FROM counts,pol,rls;
WITH keys AS (
  SELECT c.oid, c.conname, cn.nspname AS child_schema, cr.relname AS child_table,
         pn.nspname AS parent_schema, pr.relname AS parent_table, c.confmatchtype,
         string_agg(format('c.%I IS NULL', ca.attname), ' AND ' ORDER BY k.ord) AS all_null,
         string_agg(format('c.%I IS NOT NULL', ca.attname), ' AND ' ORDER BY k.ord) AS all_nonnull,
         string_agg(format('p.%I = c.%I', pa.attname, ca.attname), ' AND ' ORDER BY k.ord) AS matching
  FROM pg_constraint c
  JOIN pg_class cr ON cr.oid=c.conrelid JOIN pg_namespace cn ON cn.oid=cr.relnamespace
  JOIN pg_class pr ON pr.oid=c.confrelid JOIN pg_namespace pn ON pn.oid=pr.relnamespace
  CROSS JOIN LATERAL unnest(c.conkey, c.confkey) WITH ORDINALITY AS k(catt,patt,ord)
  JOIN pg_attribute ca ON ca.attrelid=cr.oid AND ca.attnum=k.catt
  JOIN pg_attribute pa ON pa.attrelid=pr.oid AND pa.attnum=k.patt
  WHERE c.contype='f' AND c.conparentid=0 AND cn.nspname IN ('public','auth','storage','ashtra_private','ashtra_school','ashtra_rpc_private')
  GROUP BY c.oid, c.conname, cn.nspname, cr.relname, pn.nspname, pr.relname, c.confmatchtype
), checks AS (
 SELECT format('SELECT %L AS constraint_name, count(*) AS violations FROM %I.%I c WHERE %s',
   child_schema||'.'||child_table||'.'||conname, child_schema, child_table,
   CASE WHEN confmatchtype='f' THEN format('NOT (%s) AND (NOT (%s) OR NOT EXISTS (SELECT 1 FROM %I.%I p WHERE %s))', all_null, all_nonnull, parent_schema, parent_table, matching)
   WHEN confmatchtype='s' THEN format('(%s) AND NOT EXISTS (SELECT 1 FROM %I.%I p WHERE %s)', all_nonnull, parent_schema, parent_table, matching)
   ELSE 'true' END) AS statement FROM keys
)
SELECT 'SELECT count(*) AS foreign_keys_checked, count(*) FILTER (WHERE violations > 0) AS failed_constraints, coalesce(sum(violations),0) AS total_violations FROM (' || coalesce(string_agg(statement,' UNION ALL '), 'SELECT NULL::text AS constraint_name, 0::bigint AS violations WHERE false') || ') AS results;' AS run_checks
FROM checks
\gexec
SHOW session_replication_role;
ROLLBACK;
