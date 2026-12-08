/*
# Milestone G — freight billing (RLS), Peppol-ready UBL settings, usage limits
*/

CREATE TABLE IF NOT EXISTS public.ecmr_billing (
  ecmr_id uuid PRIMARY KEY REFERENCES public.ecmrs(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  freight_price_excl_vat numeric(12, 2) CHECK (freight_price_excl_vat IS NULL OR freight_price_excl_vat >= 0),
  vat_rate_percent numeric(5, 2) NOT NULL DEFAULT 21 CHECK (vat_rate_percent >= 0 AND vat_rate_percent <= 100),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ecmr_billing_tenant_idx ON public.ecmr_billing (tenant_id);

ALTER TABLE public.ecmr_billing ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "billing_select_dispatcher" ON public.ecmr_billing;
CREATE POLICY "billing_select_dispatcher" ON public.ecmr_billing
  FOR SELECT TO authenticated
  USING (
    tenant_id IN (SELECT public.auth_user_tenant_ids())
    AND public.auth_user_has_tenant_role(tenant_id, ARRAY['owner', 'dispatcher']::public.app_role[])
  );

DROP POLICY IF EXISTS "billing_write_dispatcher" ON public.ecmr_billing;
CREATE POLICY "billing_write_dispatcher" ON public.ecmr_billing
  FOR ALL TO authenticated
  USING (
    tenant_id IN (SELECT public.auth_user_tenant_ids())
    AND public.auth_user_has_tenant_role(tenant_id, ARRAY['owner', 'dispatcher']::public.app_role[])
  )
  WITH CHECK (
    tenant_id IN (SELECT public.auth_user_tenant_ids())
    AND public.auth_user_has_tenant_role(tenant_id, ARRAY['owner', 'dispatcher']::public.app_role[])
  );

REVOKE ALL ON public.ecmr_billing FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ecmr_billing TO authenticated;

CREATE TABLE IF NOT EXISTS public.tenant_billing_settings (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  company_legal_name text,
  company_vat text,
  bookkeeping_email text,
  peppol_endpoint_id text,
  peppol_scheme text DEFAULT '0208',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tenant_billing_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_billing_settings_select" ON public.tenant_billing_settings;
CREATE POLICY "tenant_billing_settings_select" ON public.tenant_billing_settings
  FOR SELECT TO authenticated
  USING (
    tenant_id IN (SELECT public.auth_user_tenant_ids())
    AND public.auth_user_has_tenant_role(tenant_id, ARRAY['owner', 'dispatcher']::public.app_role[])
  );

DROP POLICY IF EXISTS "tenant_billing_settings_owner_write" ON public.tenant_billing_settings;
CREATE POLICY "tenant_billing_settings_owner_write" ON public.tenant_billing_settings
  FOR ALL TO authenticated
  USING (
    tenant_id IN (SELECT public.auth_user_tenant_ids())
    AND public.auth_user_has_tenant_role(tenant_id, ARRAY['owner']::public.app_role[])
  )
  WITH CHECK (
    tenant_id IN (SELECT public.auth_user_tenant_ids())
    AND public.auth_user_has_tenant_role(tenant_id, ARRAY['owner']::public.app_role[])
  );

REVOKE ALL ON public.tenant_billing_settings FROM anon;
GRANT SELECT ON public.tenant_billing_settings TO authenticated;

CREATE OR REPLACE FUNCTION public.get_ecmr_freight_billing(p_ecmr_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_row public.ecmr_billing%ROWTYPE;
BEGIN
  SELECT tenant_id INTO v_tenant FROM public.ecmrs WHERE id = p_ecmr_id;
  IF v_tenant IS NULL OR NOT public.auth_user_has_tenant_role(
    v_tenant, ARRAY['owner', 'dispatcher']::public.app_role[]
  ) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  SELECT * INTO v_row FROM public.ecmr_billing WHERE ecmr_id = p_ecmr_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('freight_price_excl_vat', null, 'vat_rate_percent', 21);
  END IF;

  RETURN jsonb_build_object(
    'freight_price_excl_vat', v_row.freight_price_excl_vat,
    'vat_rate_percent', v_row.vat_rate_percent
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.set_ecmr_freight_billing(
  p_ecmr_id uuid,
  p_price_excl_vat numeric,
  p_vat_rate_percent numeric DEFAULT 21
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  SELECT tenant_id INTO v_tenant FROM public.ecmrs WHERE id = p_ecmr_id;
  IF v_tenant IS NULL OR NOT public.auth_user_has_tenant_role(
    v_tenant, ARRAY['owner', 'dispatcher']::public.app_role[]
  ) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  INSERT INTO public.ecmr_billing (ecmr_id, tenant_id, freight_price_excl_vat, vat_rate_percent, updated_at)
  VALUES (
    p_ecmr_id,
    v_tenant,
    p_price_excl_vat,
    GREATEST(0, LEAST(COALESCE(p_vat_rate_percent, 21), 100)),
    now()
  )
  ON CONFLICT (ecmr_id) DO UPDATE SET
    freight_price_excl_vat = EXCLUDED.freight_price_excl_vat,
    vat_rate_percent = EXCLUDED.vat_rate_percent,
    updated_at = now();

  RETURN public.get_ecmr_freight_billing(p_ecmr_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_tenant_billing_settings()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_row public.tenant_billing_settings%ROWTYPE;
BEGIN
  SELECT tenant_id INTO v_tenant
  FROM public.tenant_memberships
  WHERE user_id = auth.uid()
  LIMIT 1;

  IF v_tenant IS NULL THEN
    RETURN '{}'::jsonb;
  END IF;

  IF NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['owner', 'dispatcher']::public.app_role[]) THEN
    RETURN '{}'::jsonb;
  END IF;

  SELECT * INTO v_row FROM public.tenant_billing_settings WHERE tenant_id = v_tenant;
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'company_legal_name', null,
      'company_vat', null,
      'bookkeeping_email', null,
      'peppol_endpoint_id', null,
      'peppol_scheme', '0208'
    );
  END IF;

  RETURN jsonb_build_object(
    'company_legal_name', v_row.company_legal_name,
    'company_vat', v_row.company_vat,
    'bookkeeping_email', v_row.bookkeeping_email,
    'peppol_endpoint_id', v_row.peppol_endpoint_id,
    'peppol_scheme', coalesce(v_row.peppol_scheme, '0208')
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.save_tenant_billing_settings(
  p_company_legal_name text DEFAULT NULL,
  p_company_vat text DEFAULT NULL,
  p_bookkeeping_email text DEFAULT NULL,
  p_peppol_endpoint_id text DEFAULT NULL,
  p_peppol_scheme text DEFAULT NULL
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

  IF coalesce(nullif(trim(p_peppol_endpoint_id), ''), '') <> '' AND v_plan NOT IN ('professional', 'enterprise') THEN
    RAISE EXCEPTION 'Peppol settings require Professional or Enterprise plan';
  END IF;

  INSERT INTO public.tenant_billing_settings (
    tenant_id,
    company_legal_name,
    company_vat,
    bookkeeping_email,
    peppol_endpoint_id,
    peppol_scheme,
    updated_at
  )
  VALUES (
    v_tenant,
    nullif(trim(p_company_legal_name), ''),
    nullif(trim(p_company_vat), ''),
    nullif(trim(p_bookkeeping_email), ''),
    nullif(trim(p_peppol_endpoint_id), ''),
    nullif(trim(coalesce(p_peppol_scheme, '0208')), ''),
    now()
  )
  ON CONFLICT (tenant_id) DO UPDATE SET
    company_legal_name = EXCLUDED.company_legal_name,
    company_vat = EXCLUDED.company_vat,
    bookkeeping_email = EXCLUDED.bookkeeping_email,
    peppol_endpoint_id = EXCLUDED.peppol_endpoint_id,
    peppol_scheme = coalesce(EXCLUDED.peppol_scheme, tenant_billing_settings.peppol_scheme),
    updated_at = now();

  RETURN public.get_tenant_billing_settings();
END;
$$;

CREATE OR REPLACE FUNCTION public.get_tenant_billing_usage()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_plan text;
  v_count bigint;
  v_limit integer;
BEGIN
  SELECT tm.tenant_id INTO v_tenant
  FROM public.tenant_memberships tm
  WHERE tm.user_id = auth.uid()
  LIMIT 1;

  IF v_tenant IS NULL THEN
    RETURN jsonb_build_object('cmr_count_year', 0, 'plan', 'starter', 'cmr_limit_year', 300);
  END IF;

  SELECT plan INTO v_plan FROM public.tenants WHERE id = v_tenant;

  SELECT count(*) INTO v_count
  FROM public.ecmrs
  WHERE tenant_id = v_tenant
    AND created_at >= date_trunc('year', now() AT TIME ZONE 'UTC');

  v_limit := CASE v_plan
    WHEN 'enterprise' THEN 2500
    WHEN 'professional' THEN 1000
    ELSE 300
  END;

  RETURN jsonb_build_object(
    'cmr_count_year', v_count,
    'plan', v_plan,
    'cmr_limit_year', v_limit
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_ecmr_freight_billing(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_ecmr_freight_billing(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.set_ecmr_freight_billing(uuid, numeric, numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_ecmr_freight_billing(uuid, numeric, numeric) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.get_tenant_billing_settings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_tenant_billing_settings() TO authenticated;

REVOKE EXECUTE ON FUNCTION public.save_tenant_billing_settings(text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_tenant_billing_settings(text, text, text, text, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.get_tenant_billing_usage() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_tenant_billing_usage() TO authenticated;