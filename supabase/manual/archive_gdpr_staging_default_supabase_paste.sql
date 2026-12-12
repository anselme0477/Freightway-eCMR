-- FreightWay — run entire script in Supabase SQL Editor (one paste).
-- Required before / alongside the app deploy that stops legacy_public photo uploads.

UPDATE public.tenant_archive_settings
SET archive_mode = 'gdpr_staging', updated_at = now()
WHERE archive_mode = 'legacy_public';

CREATE OR REPLACE FUNCTION public.get_tenant_archive_settings()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_row public.tenant_archive_settings%ROWTYPE;
BEGIN
  SELECT tenant_id INTO v_tenant
  FROM public.tenant_memberships
  WHERE user_id = auth.uid()
  LIMIT 1;

  IF v_tenant IS NULL THEN
    RETURN jsonb_build_object(
      'archive_mode', 'gdpr_staging',
      'staging_ttl_hours', 48,
      'metadata_retention_years', 10,
      'webhook_url', null
    );
  END IF;

  SELECT * INTO v_row FROM public.tenant_archive_settings WHERE tenant_id = v_tenant;
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'archive_mode', 'gdpr_staging',
      'staging_ttl_hours', 48,
      'metadata_retention_years', 10,
      'webhook_url', null
    );
  END IF;

  RETURN jsonb_build_object(
    'archive_mode', CASE WHEN v_row.archive_mode = 'legacy_public' THEN 'gdpr_staging' ELSE v_row.archive_mode END,
    'staging_ttl_hours', v_row.staging_ttl_hours,
    'metadata_retention_years', v_row.metadata_retention_years,
    'webhook_url', v_row.webhook_url,
    'has_webhook_secret', v_row.webhook_secret IS NOT NULL AND length(v_row.webhook_secret) > 0
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.save_tenant_archive_settings(
  p_mode public.archive_mode,
  p_webhook_url text DEFAULT NULL,
  p_webhook_secret text DEFAULT NULL,
  p_staging_ttl_hours integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_plan text;
  v_mode public.archive_mode := p_mode;
  v_ttl integer := COALESCE(NULLIF(p_staging_ttl_hours, 0), 48);
BEGIN
  SELECT tm.tenant_id INTO v_tenant FROM public.tenant_memberships tm WHERE tm.user_id = auth.uid() LIMIT 1;
  IF v_tenant IS NULL THEN RAISE EXCEPTION 'No tenant membership'; END IF;
  IF NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['owner']::public.app_role[]) THEN
    RAISE EXCEPTION 'Owner role required';
  END IF;

  IF v_mode = 'legacy_public' THEN
    v_mode := 'gdpr_staging';
  END IF;

  SELECT plan INTO v_plan FROM public.tenants WHERE id = v_tenant;
  IF v_mode IN ('webhook', 'manual') AND v_plan NOT IN ('pro', 'enterprise', 'trial') THEN
    RAISE EXCEPTION 'Archive mode requires Pro plan or higher';
  END IF;
  IF v_mode = 'webhook' AND coalesce(trim(p_webhook_url), '') = '' THEN
    RAISE EXCEPTION 'Webhook URL is required for webhook mode';
  END IF;

  INSERT INTO public.tenant_archive_settings (tenant_id, archive_mode, webhook_url, webhook_secret, staging_ttl_hours, updated_at)
  VALUES (v_tenant, v_mode, nullif(trim(p_webhook_url), ''),
    CASE WHEN coalesce(trim(p_webhook_secret), '') = '' THEN NULL ELSE trim(p_webhook_secret) END,
    GREATEST(1, LEAST(v_ttl, 168)), now())
  ON CONFLICT (tenant_id) DO UPDATE SET
    archive_mode = EXCLUDED.archive_mode,
    webhook_url = EXCLUDED.webhook_url,
    webhook_secret = COALESCE(EXCLUDED.webhook_secret, tenant_archive_settings.webhook_secret),
    staging_ttl_hours = EXCLUDED.staging_ttl_hours,
    updated_at = now();
  RETURN public.get_tenant_archive_settings();
END;
$$;

CREATE OR REPLACE FUNCTION public.register_ecmr_staging_file(
  p_tenant_id uuid,
  p_object_path text,
  p_kind text DEFAULT 'driver_photo',
  p_ecmr_id uuid DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ttl_hours integer := 48;
  v_mode public.archive_mode := 'gdpr_staging';
  v_expires timestamptz;
BEGIN
  IF p_tenant_id IS NULL OR NOT (p_tenant_id IN (SELECT public.auth_user_tenant_ids())) THEN
    RAISE EXCEPTION 'Tenant not allowed';
  END IF;

  SELECT tas.archive_mode, tas.staging_ttl_hours
  INTO v_mode, v_ttl_hours
  FROM public.tenant_archive_settings tas
  WHERE tas.tenant_id = p_tenant_id;

  IF v_mode IS NULL OR v_mode = 'legacy_public' THEN
    v_mode := 'gdpr_staging';
    v_ttl_hours := COALESCE(v_ttl_hours, 48);
  END IF;

  v_expires := now() + make_interval(hours => GREATEST(1, COALESCE(v_ttl_hours, 48)));

  INSERT INTO public.ecmr_staging_files (tenant_id, ecmr_id, object_path, kind, expires_at)
  VALUES (p_tenant_id, p_ecmr_id, p_object_path, coalesce(nullif(trim(p_kind), ''), 'driver_photo'), v_expires)
  ON CONFLICT (bucket_id, object_path) DO UPDATE SET
    ecmr_id = COALESCE(EXCLUDED.ecmr_id, ecmr_staging_files.ecmr_id),
    expires_at = EXCLUDED.expires_at;

  RETURN 'freightway-staging:ecmr-staging/' || p_object_path;
END;
$$;