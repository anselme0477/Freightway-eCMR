/*
# Milestone F — GDPR staging TTL & BYO archive settings

1. Private `ecmr-staging` bucket (tenant-prefixed paths, 48h TTL registry)
2. `tenant_archive_settings` + `ecmr_staging_files`
3. RPCs: settings CRUD, register staging, mark delivered, purge expired
*/

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'archive_mode') THEN
    CREATE TYPE public.archive_mode AS ENUM ('legacy_public', 'gdpr_staging', 'webhook', 'manual');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.tenant_archive_settings (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  archive_mode public.archive_mode NOT NULL DEFAULT 'legacy_public',
  webhook_url text,
  webhook_secret text,
  staging_ttl_hours integer NOT NULL DEFAULT 48 CHECK (staging_ttl_hours >= 1 AND staging_ttl_hours <= 168),
  metadata_retention_years integer NOT NULL DEFAULT 10 CHECK (metadata_retention_years >= 7 AND metadata_retention_years <= 10),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tenant_archive_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_select_archive_settings" ON public.tenant_archive_settings;
CREATE POLICY "tenant_select_archive_settings" ON public.tenant_archive_settings
  FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT public.auth_user_tenant_ids()));

DROP POLICY IF EXISTS "tenant_update_archive_settings" ON public.tenant_archive_settings;
CREATE POLICY "tenant_update_archive_settings" ON public.tenant_archive_settings
  FOR ALL TO authenticated
  USING (
    tenant_id IN (SELECT public.auth_user_tenant_ids())
    AND public.auth_user_has_tenant_role(tenant_id, ARRAY['owner']::public.app_role[])
  )
  WITH CHECK (
    tenant_id IN (SELECT public.auth_user_tenant_ids())
    AND public.auth_user_has_tenant_role(tenant_id, ARRAY['owner']::public.app_role[])
  );

REVOKE ALL ON public.tenant_archive_settings FROM anon;
GRANT SELECT ON public.tenant_archive_settings TO authenticated;

CREATE TABLE IF NOT EXISTS public.ecmr_staging_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  ecmr_id uuid REFERENCES public.ecmrs(id) ON DELETE SET NULL,
  bucket_id text NOT NULL DEFAULT 'ecmr-staging',
  object_path text NOT NULL,
  kind text NOT NULL DEFAULT 'driver_photo' CHECK (kind IN ('driver_photo', 'pdf_export')),
  expires_at timestamptz NOT NULL,
  delivered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (bucket_id, object_path)
);

CREATE INDEX IF NOT EXISTS ecmr_staging_files_expires_idx ON public.ecmr_staging_files (expires_at);
CREATE INDEX IF NOT EXISTS ecmr_staging_files_ecmr_idx ON public.ecmr_staging_files (ecmr_id);

ALTER TABLE public.ecmr_staging_files ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_select_staging_files" ON public.ecmr_staging_files;
CREATE POLICY "tenant_select_staging_files" ON public.ecmr_staging_files
  FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT public.auth_user_tenant_ids()));

DROP POLICY IF EXISTS "tenant_insert_staging_files" ON public.ecmr_staging_files;
CREATE POLICY "tenant_insert_staging_files" ON public.ecmr_staging_files
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id IN (SELECT public.auth_user_tenant_ids()));

DROP POLICY IF EXISTS "tenant_update_staging_files" ON public.ecmr_staging_files;
CREATE POLICY "tenant_update_staging_files" ON public.ecmr_staging_files
  FOR UPDATE TO authenticated
  USING (tenant_id IN (SELECT public.auth_user_tenant_ids()))
  WITH CHECK (tenant_id IN (SELECT public.auth_user_tenant_ids()));

REVOKE ALL ON public.ecmr_staging_files FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.ecmr_staging_files TO authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'ecmr-staging',
  'ecmr-staging',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "ecmr_staging_tenant_insert" ON storage.objects;
CREATE POLICY "ecmr_staging_tenant_insert" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'ecmr-staging'
  AND (storage.foldername(name))[1] IN (
    SELECT tm.tenant_id::text FROM public.tenant_memberships tm WHERE tm.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "ecmr_staging_tenant_select" ON storage.objects;
CREATE POLICY "ecmr_staging_tenant_select" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'ecmr-staging'
  AND (storage.foldername(name))[1] IN (
    SELECT tm.tenant_id::text FROM public.tenant_memberships tm WHERE tm.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "ecmr_staging_tenant_delete" ON storage.objects;
CREATE POLICY "ecmr_staging_tenant_delete" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'ecmr-staging'
  AND (storage.foldername(name))[1] IN (
    SELECT tm.tenant_id::text FROM public.tenant_memberships tm WHERE tm.user_id = auth.uid()
  )
);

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
    RETURN jsonb_build_object('archive_mode', 'legacy_public', 'staging_ttl_hours', 48, 'metadata_retention_years', 10);
  END IF;

  SELECT * INTO v_row FROM public.tenant_archive_settings WHERE tenant_id = v_tenant;
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'archive_mode', 'legacy_public',
      'staging_ttl_hours', 48,
      'metadata_retention_years', 10,
      'webhook_url', null
    );
  END IF;

  RETURN jsonb_build_object(
    'archive_mode', v_row.archive_mode,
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
  v_ttl integer := COALESCE(NULLIF(p_staging_ttl_hours, 0), 48);
BEGIN
  SELECT tm.tenant_id INTO v_tenant
  FROM public.tenant_memberships tm
  WHERE tm.user_id = auth.uid()
  LIMIT 1;

  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'No tenant membership';
  END IF;

  IF NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['owner']::public.app_role[]) THEN
    RAISE EXCEPTION 'Owner role required';
  END IF;

  SELECT plan INTO v_plan FROM public.tenants WHERE id = v_tenant;

  IF p_mode IN ('gdpr_staging', 'webhook', 'manual') AND v_plan NOT IN ('professional', 'enterprise') THEN
    RAISE EXCEPTION 'Archive mode requires Professional or Enterprise plan';
  END IF;

  IF p_mode = 'webhook' AND coalesce(trim(p_webhook_url), '') = '' THEN
    RAISE EXCEPTION 'Webhook URL is required for webhook mode';
  END IF;

  INSERT INTO public.tenant_archive_settings (tenant_id, archive_mode, webhook_url, webhook_secret, staging_ttl_hours, updated_at)
  VALUES (
    v_tenant,
    p_mode,
    nullif(trim(p_webhook_url), ''),
  CASE
    WHEN coalesce(trim(p_webhook_secret), '') = '' THEN NULL
    ELSE trim(p_webhook_secret)
  END,
    GREATEST(1, LEAST(v_ttl, 168)),
    now()
  )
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
  v_mode public.archive_mode := 'legacy_public';
  v_expires timestamptz;
BEGIN
  IF p_tenant_id IS NULL OR NOT (p_tenant_id IN (SELECT public.auth_user_tenant_ids())) THEN
    RAISE EXCEPTION 'Tenant not allowed';
  END IF;

  SELECT tas.archive_mode, tas.staging_ttl_hours
  INTO v_mode, v_ttl_hours
  FROM public.tenant_archive_settings tas
  WHERE tas.tenant_id = p_tenant_id;

  IF v_mode = 'legacy_public' THEN
    RAISE EXCEPTION 'Tenant is not using GDPR staging';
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

CREATE OR REPLACE FUNCTION public.mark_ecmr_staging_delivered(p_ecmr_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, storage
AS $$
DECLARE
  v_count integer := 0;
  v_tenant uuid;
BEGIN
  SELECT tenant_id INTO v_tenant FROM public.ecmrs WHERE id = p_ecmr_id;
  IF v_tenant IS NULL OR NOT (v_tenant IN (SELECT public.auth_user_tenant_ids())) THEN
    RAISE EXCEPTION 'e-CMR not allowed';
  END IF;

  UPDATE public.ecmr_staging_files
  SET delivered_at = now(),
      expires_at = now() + interval '1 hour'
  WHERE ecmr_id = p_ecmr_id AND delivered_at IS NULL;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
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
  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_ecmr_archive_webhook_config(p_ecmr_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.ecmrs%ROWTYPE;
  v_settings public.tenant_archive_settings%ROWTYPE;
BEGIN
  SELECT * INTO v_row FROM public.ecmrs WHERE id = p_ecmr_id;
  IF NOT FOUND OR NOT (v_row.tenant_id IN (SELECT public.auth_user_tenant_ids())) THEN
    RAISE EXCEPTION 'e-CMR not allowed';
  END IF;

  SELECT * INTO v_settings FROM public.tenant_archive_settings WHERE tenant_id = v_row.tenant_id;
  IF NOT FOUND OR v_settings.archive_mode <> 'webhook' THEN
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object(
    'webhook_url', v_settings.webhook_url,
    'webhook_secret', v_settings.webhook_secret,
    'reference_number', v_row.reference_number,
    'official_cmr_number', v_row.official_cmr_number,
    'export_hash', v_row.export_hash,
    'export_hash_at', v_row.export_hash_at,
    'immutable_at', v_row.immutable_at,
    'document_url', v_row.document_url
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_tenant_archive_settings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_tenant_archive_settings() TO authenticated;

REVOKE EXECUTE ON FUNCTION public.save_tenant_archive_settings(public.archive_mode, text, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_tenant_archive_settings(public.archive_mode, text, text, integer) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.register_ecmr_staging_file(uuid, text, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_ecmr_staging_file(uuid, text, text, uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.mark_ecmr_staging_delivered(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_ecmr_staging_delivered(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.purge_expired_staging_files() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.purge_expired_staging_files() TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_ecmr_archive_webhook_config(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_ecmr_archive_webhook_config(uuid) TO authenticated;