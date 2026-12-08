/*
# Milestone H — integrations settings (Google Calendar defaults) + OCR import audit
*/

CREATE TABLE IF NOT EXISTS public.tenant_integration_settings (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  calendar_enabled boolean NOT NULL DEFAULT false,
  default_event_minutes integer NOT NULL DEFAULT 120 CHECK (default_event_minutes >= 15 AND default_event_minutes <= 480),
  timezone text NOT NULL DEFAULT 'Europe/Brussels',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tenant_integration_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_integrations_select" ON public.tenant_integration_settings;
CREATE POLICY "tenant_integrations_select" ON public.tenant_integration_settings
  FOR SELECT TO authenticated
  USING (
    tenant_id IN (SELECT public.auth_user_tenant_ids())
    AND public.auth_user_has_tenant_role(tenant_id, ARRAY['owner', 'dispatcher']::public.app_role[])
  );

DROP POLICY IF EXISTS "tenant_integrations_owner_write" ON public.tenant_integration_settings;
CREATE POLICY "tenant_integrations_owner_write" ON public.tenant_integration_settings
  FOR ALL TO authenticated
  USING (
    tenant_id IN (SELECT public.auth_user_tenant_ids())
    AND public.auth_user_has_tenant_role(tenant_id, ARRAY['owner']::public.app_role[])
  )
  WITH CHECK (
    tenant_id IN (SELECT public.auth_user_tenant_ids())
    AND public.auth_user_has_tenant_role(tenant_id, ARRAY['owner']::public.app_role[])
  );

REVOKE ALL ON public.tenant_integration_settings FROM anon;
GRANT SELECT ON public.tenant_integration_settings TO authenticated;

CREATE TABLE IF NOT EXISTS public.ecmr_import_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  source_filename text,
  extracted_chars integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ecmr_import_log_tenant_idx ON public.ecmr_import_log (tenant_id, created_at DESC);

ALTER TABLE public.ecmr_import_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_import_log_select" ON public.ecmr_import_log;
CREATE POLICY "tenant_import_log_select" ON public.ecmr_import_log
  FOR SELECT TO authenticated
  USING (
    tenant_id IN (SELECT public.auth_user_tenant_ids())
    AND public.auth_user_has_tenant_role(tenant_id, ARRAY['owner', 'dispatcher']::public.app_role[])
  );

DROP POLICY IF EXISTS "tenant_import_log_insert" ON public.ecmr_import_log;
CREATE POLICY "tenant_import_log_insert" ON public.ecmr_import_log
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id IN (SELECT public.auth_user_tenant_ids()));

REVOKE ALL ON public.ecmr_import_log FROM anon;
GRANT SELECT, INSERT ON public.ecmr_import_log TO authenticated;

CREATE OR REPLACE FUNCTION public.get_tenant_integration_settings()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_row public.tenant_integration_settings%ROWTYPE;
BEGIN
  SELECT tenant_id INTO v_tenant FROM public.tenant_memberships WHERE user_id = auth.uid() LIMIT 1;
  IF v_tenant IS NULL OR NOT public.auth_user_has_tenant_role(
    v_tenant, ARRAY['owner', 'dispatcher']::public.app_role[]
  ) THEN
    RETURN jsonb_build_object('calendar_enabled', false, 'default_event_minutes', 120, 'timezone', 'Europe/Brussels');
  END IF;

  SELECT * INTO v_row FROM public.tenant_integration_settings WHERE tenant_id = v_tenant;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('calendar_enabled', false, 'default_event_minutes', 120, 'timezone', 'Europe/Brussels');
  END IF;

  RETURN jsonb_build_object(
    'calendar_enabled', v_row.calendar_enabled,
    'default_event_minutes', v_row.default_event_minutes,
    'timezone', v_row.timezone
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.save_tenant_integration_settings(
  p_calendar_enabled boolean,
  p_default_event_minutes integer DEFAULT 120,
  p_timezone text DEFAULT 'Europe/Brussels'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_plan text;
BEGIN
  SELECT tm.tenant_id INTO v_tenant FROM public.tenant_memberships tm WHERE tm.user_id = auth.uid() LIMIT 1;
  IF v_tenant IS NULL THEN RAISE EXCEPTION 'No tenant membership'; END IF;
  IF NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['owner']::public.app_role[]) THEN
    RAISE EXCEPTION 'Owner role required';
  END IF;

  SELECT plan INTO v_plan FROM public.tenants WHERE id = v_tenant;
  IF p_calendar_enabled AND v_plan NOT IN ('professional', 'enterprise') THEN
    RAISE EXCEPTION 'Google Calendar requires Professional or Enterprise plan';
  END IF;

  INSERT INTO public.tenant_integration_settings (tenant_id, calendar_enabled, default_event_minutes, timezone, updated_at)
  VALUES (
    v_tenant,
    p_calendar_enabled,
    GREATEST(15, LEAST(COALESCE(p_default_event_minutes, 120), 480)),
    coalesce(nullif(trim(p_timezone), ''), 'Europe/Brussels'),
    now()
  )
  ON CONFLICT (tenant_id) DO UPDATE SET
    calendar_enabled = EXCLUDED.calendar_enabled,
    default_event_minutes = EXCLUDED.default_event_minutes,
    timezone = EXCLUDED.timezone,
    updated_at = now();

  RETURN public.get_tenant_integration_settings();
END;
$$;

CREATE OR REPLACE FUNCTION public.log_ecmr_pdf_import(p_filename text, p_extracted_chars integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  SELECT tenant_id INTO v_tenant FROM public.tenant_memberships WHERE user_id = auth.uid() LIMIT 1;
  IF v_tenant IS NULL THEN RETURN; END IF;

  INSERT INTO public.ecmr_import_log (tenant_id, created_by, source_filename, extracted_chars)
  VALUES (v_tenant, auth.uid(), nullif(trim(p_filename), ''), GREATEST(0, COALESCE(p_extracted_chars, 0)));
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_tenant_integration_settings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_tenant_integration_settings() TO authenticated;

REVOKE EXECUTE ON FUNCTION public.save_tenant_integration_settings(boolean, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_tenant_integration_settings(boolean, integer, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.log_ecmr_pdf_import(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_ecmr_pdf_import(text, integer) TO authenticated;