/*
Milestone I ops — run once in Supabase SQL Editor

1. Enable pg_cron (Integrations → Cron, or run the extension block below).
2. Paste and run this entire file.
3. Confirm job + run purge once (see bottom).
*/

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
GRANT USAGE ON SCHEMA cron TO postgres;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA cron TO postgres;

DO $outer$
DECLARE
  v_job_id bigint;
BEGIN
  IF to_regnamespace('cron') IS NULL THEN
    RAISE EXCEPTION 'Enable pg_cron in Database → Extensions, then run this script again.';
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

-- Job registered (should show one row):
SELECT jobid, jobname, schedule, command, active FROM cron.job
WHERE jobname = 'purge_expired_staging_files_daily';

-- Run purge now (records last run in platform_ops_runs after Phase 4 SQL):
SELECT public.purge_expired_staging_files() AS rows_purged;