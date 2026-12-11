/*
FreightWay — Milestone I Phase 4 + daily staging purge (one paste)

PREREQ: Phase 2 + Phase 3 already applied on this project
  (milestone_i_phase2 via migration, milestone_i_phase3_supabase_paste.sql).

OPTION A — Dashboard: Integrations → **Cron** → Enable (or Database → Extensions → pg_cron).
OPTION B — Run the block below first if cron schema is missing, then re-run this whole file.

  CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
  GRANT USAGE ON SCHEMA cron TO postgres;
  GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA cron TO postgres;

Then paste and run THIS ENTIRE FILE in SQL Editor.
*/

/* ========== pg_cron (no-op if already enabled) ========== */

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;

GRANT USAGE ON SCHEMA cron TO postgres;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA cron TO postgres;

/* ========== Phase 4 — rate limits, gdpr_staging default, purge telemetry, super-admin ========== */

CREATE TABLE IF NOT EXISTS public.public_rpc_rate_limits (
  bucket text PRIMARY KEY,
  window_start timestamptz NOT NULL,
  hit_count integer NOT NULL DEFAULT 0
);

ALTER TABLE public.public_rpc_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.platform_ops_runs (
  job text PRIMARY KEY,
  last_run_at timestamptz NOT NULL,
  last_count integer,
  meta jsonb
);

ALTER TABLE public.platform_ops_runs ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.public_rpc_rate_limit_exceeded(p_route text, p_limit integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_bucket text;
  v_minute timestamptz := date_trunc('minute', now());
  v_hits integer;
BEGIN
  IF p_limit IS NULL OR p_limit < 1 THEN
    RETURN false;
  END IF;

  v_bucket := left(trim(p_route), 32) || ':' || left(coalesce(public.request_client_ip(), 'unknown'), 80);

  INSERT INTO public.public_rpc_rate_limits AS r (bucket, window_start, hit_count)
  VALUES (v_bucket, v_minute, 1)
  ON CONFLICT (bucket) DO UPDATE
    SET window_start = CASE
          WHEN r.window_start < EXCLUDED.window_start THEN EXCLUDED.window_start
          ELSE r.window_start
        END,
        hit_count = CASE
          WHEN r.window_start < EXCLUDED.window_start THEN 1
          ELSE r.hit_count + 1
        END
  RETURNING hit_count INTO v_hits;

  RETURN v_hits > p_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.public_rpc_rate_limit_exceeded(text, integer) FROM PUBLIC;

ALTER TABLE public.tenant_archive_settings
  ALTER COLUMN archive_mode SET DEFAULT 'gdpr_staging';

CREATE OR REPLACE FUNCTION public.register_tenant_for_user(p_company_name text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text := trim(p_company_name);
  v_tenant_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF v_name IS NULL OR length(v_name) < 2 THEN RAISE EXCEPTION 'Company name is required'; END IF;
  IF public.user_has_active_membership() THEN
    RAISE EXCEPTION 'User already belongs to a company';
  END IF;

  PERFORM public.ensure_profile();

  INSERT INTO public.tenants (name, plan, billing_status, trial_ends_at)
  VALUES (v_name, 'trial', 'trialing', now() + interval '30 days')
  RETURNING id INTO v_tenant_id;

  INSERT INTO public.tenant_memberships (tenant_id, user_id, role, status)
  VALUES (v_tenant_id, auth.uid(), 'owner', 'active');

  INSERT INTO public.tenant_archive_settings (tenant_id, archive_mode, staging_ttl_hours)
  VALUES (v_tenant_id, 'gdpr_staging', 48)
  ON CONFLICT (tenant_id) DO NOTHING;

  RETURN v_tenant_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.purge_expired_staging_files()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, storage
AS $$
DECLARE
  v_count integer := 0;
  r record;
BEGIN
  FOR r IN
    SELECT id, object_path FROM public.ecmr_staging_files WHERE expires_at <= now()
  LOOP
    DELETE FROM storage.objects WHERE bucket_id = 'ecmr-staging' AND name = r.object_path;
    DELETE FROM public.ecmr_staging_files WHERE id = r.id;
    v_count := v_count + 1;
  END LOOP;

  INSERT INTO public.platform_ops_runs (job, last_run_at, last_count, meta)
  VALUES ('purge_expired_staging_files', now(), v_count, jsonb_build_object('ok', true))
  ON CONFLICT (job) DO UPDATE
    SET last_run_at = EXCLUDED.last_run_at,
        last_count = EXCLUDED.last_count,
        meta = EXCLUDED.meta;

  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.super_admin_overview()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_mrr numeric := 0;
  v_ecmr_total bigint;
  v_ecmr_sealed bigint;
  v_purge_at timestamptz;
  v_purge_count integer;
BEGIN
  IF NOT public.auth_is_super_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;

  SELECT count(*) INTO v_ecmr_total FROM public.ecmrs;
  SELECT count(*) INTO v_ecmr_sealed FROM public.ecmrs WHERE sealed_at IS NOT NULL;

  SELECT last_run_at, last_count INTO v_purge_at, v_purge_count
  FROM public.platform_ops_runs
  WHERE job = 'purge_expired_staging_files';

  SELECT coalesce(sum(CASE plan
    WHEN 'start' THEN 25 WHEN 'plus' THEN 50 WHEN 'pro' THEN 100 WHEN 'enterprise' THEN 150 ELSE 0
  END), 0) INTO v_mrr
  FROM public.tenants
  WHERE billing_status IN ('active', 'trialing') AND suspended_at IS NULL AND plan <> 'trial';

  RETURN jsonb_build_object(
    'tenant_count', (SELECT count(*) FROM public.tenants),
    'active_trials', (SELECT count(*) FROM public.tenants WHERE plan = 'trial' AND billing_status = 'trialing'),
    'plan_start', (SELECT count(*) FROM public.tenants WHERE plan = 'start'),
    'plan_plus', (SELECT count(*) FROM public.tenants WHERE plan = 'plus'),
    'plan_pro', (SELECT count(*) FROM public.tenants WHERE plan = 'pro'),
    'plan_enterprise', (SELECT count(*) FROM public.tenants WHERE plan = 'enterprise'),
    'mrr_eur', v_mrr,
    'arr_eur', v_mrr * 12,
    'ecmr_total', v_ecmr_total,
    'ecmr_sealed', v_ecmr_sealed,
    'ecmr_sealed_pct', CASE WHEN v_ecmr_total > 0 THEN round((v_ecmr_sealed::numeric / v_ecmr_total::numeric) * 100, 1) ELSE 0 END,
    'staging_purge_last_run_at', v_purge_at,
    'staging_purge_last_count', v_purge_count
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.public_track_ecmr(p_lookup text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.ecmrs;
  v_lookup text := upper(trim(p_lookup));
BEGIN
  IF public.public_rpc_rate_limit_exceeded('track', 45) THEN
    RETURN jsonb_build_object('found', false, 'error', 'rate_limited');
  END IF;

  IF length(v_lookup) < 2 THEN
    RETURN jsonb_build_object('found', false, 'error', 'invalid_lookup');
  END IF;

  SELECT * INTO v_row
  FROM public.ecmrs
  WHERE upper(trim(reference_number)) = v_lookup
     OR (official_cmr_number IS NOT NULL AND upper(trim(official_cmr_number)) = v_lookup)
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_row.id IS NULL THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  RETURN public.public_track_payload_for_ecmr(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.public_lookup_by_code(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_normalized text;
  v_hash text;
  v_row public.ecmrs;
BEGIN
  IF public.public_rpc_rate_limit_exceeded('code', 20) THEN
    RETURN jsonb_build_object('found', false, 'error', 'rate_limited');
  END IF;

  v_normalized := public.normalize_verification_code(p_code);
  IF length(v_normalized) <> 26 THEN
    RETURN jsonb_build_object('found', false, 'error', 'invalid_code');
  END IF;

  v_hash := public.hash_verification_code(v_normalized);

  SELECT * INTO v_row
  FROM public.ecmrs
  WHERE verification_code_hash = v_hash
  LIMIT 1;

  IF v_row.id IS NULL THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  RETURN public.public_track_payload_for_ecmr(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.public_verify_ecmr(p_lookup text, p_export_hash text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.ecmrs;
  v_lookup text := upper(trim(p_lookup));
  v_hash text := lower(trim(coalesce(p_export_hash, '')));
BEGIN
  IF public.public_rpc_rate_limit_exceeded('verify', 30) THEN
    RETURN jsonb_build_object('found', false, 'valid', false, 'error', 'rate_limited');
  END IF;

  IF length(v_lookup) < 2 OR length(v_hash) < 64 THEN
    RETURN jsonb_build_object('found', false, 'valid', false, 'error', 'invalid_input');
  END IF;

  SELECT * INTO v_row
  FROM public.ecmrs
  WHERE upper(trim(reference_number)) = v_lookup
     OR (official_cmr_number IS NOT NULL AND upper(trim(official_cmr_number)) = v_lookup)
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_row.id IS NULL THEN
    RETURN jsonb_build_object('found', false, 'valid', false);
  END IF;

  RETURN jsonb_build_object(
    'found', true,
    'valid', v_row.export_hash IS NOT NULL AND lower(v_row.export_hash) = v_hash,
    'reference_number', v_row.reference_number,
    'official_cmr_number', v_row.official_cmr_number,
    'export_hash_at', v_row.export_hash_at,
    'has_export_hash', v_row.export_hash IS NOT NULL
  );
END;
$$;

/* ========== Ops — pg_cron daily purge + run once now ========== */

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

/* ========== Smoke (read-only) ========== */

SELECT jobid, jobname, schedule, active FROM cron.job
WHERE jobname = 'purge_expired_staging_files_daily';

SELECT public.purge_expired_staging_files() AS rows_purged;

SELECT job, last_run_at, last_count FROM public.platform_ops_runs
WHERE job = 'purge_expired_staging_files';