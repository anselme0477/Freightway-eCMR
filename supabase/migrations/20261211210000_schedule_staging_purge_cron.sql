/*
# Milestone I ops — daily GDPR staging purge (pg_cron)

Requires pg_cron: Supabase Dashboard → Database → Extensions → enable **pg_cron**.
Then run `supabase/manual/milestone_i_ops_purge_cron_supabase_paste.sql` in SQL Editor
(or apply this migration on linked projects).
*/

DO $outer$
DECLARE
  v_job_id bigint;
BEGIN
  IF to_regnamespace('cron') IS NULL THEN
    RAISE NOTICE 'pg_cron schema not found — enable the pg_cron extension in Supabase Dashboard, then re-run.';
    RETURN;
  END IF;

  FOR v_job_id IN SELECT jobid FROM cron.job WHERE jobname = 'purge_expired_staging_files_daily'
  LOOP
    PERFORM cron.unschedule(v_job_id);
  END LOOP;

  PERFORM cron.schedule(
    'purge_expired_staging_files_daily',
    '5 2 * * *',
  $cmd$SELECT public.purge_expired_staging_files();$cmd$
  );
END $outer$;