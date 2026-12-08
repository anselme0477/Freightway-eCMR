/*
# Platform 4-tier plans + super admin

Migrates starter/professional/enterprise → start/plus/enterprise (pro for manual assignment).
Adds profiles.is_super_admin, tenant billing fields, usage helpers, super-admin RPCs.
*/

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  is_super_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid());

REVOKE ALL ON public.profiles FROM anon;
GRANT SELECT ON public.profiles TO authenticated;

CREATE OR REPLACE FUNCTION public.auth_is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(
    (SELECT is_super_admin FROM public.profiles WHERE id = auth.uid()),
    false
  );
$$;

CREATE OR REPLACE FUNCTION public.ensure_profile()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id) VALUES (auth.uid())
  ON CONFLICT (id) DO NOTHING;
END;
$$;

GRANT EXECUTE ON FUNCTION public.ensure_profile() TO authenticated;

ALTER TABLE public.tenants DROP CONSTRAINT IF EXISTS tenants_plan_check;

UPDATE public.tenants SET plan = CASE plan
  WHEN 'starter' THEN 'start'
  WHEN 'professional' THEN 'plus'
  WHEN 'enterprise' THEN 'enterprise'
  ELSE plan
END
WHERE plan IN ('starter', 'professional', 'enterprise');

ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS billing_status text NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS billing_interval text NOT NULL DEFAULT 'monthly',
  ADD COLUMN IF NOT EXISTS trial_ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS bonus_cmr_credits integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS suspended_at timestamptz,
  ADD COLUMN IF NOT EXISTS company_vat text;

UPDATE public.tenants
SET trial_ends_at = created_at + interval '30 days'
WHERE plan = 'trial' AND trial_ends_at IS NULL;

ALTER TABLE public.tenants DROP CONSTRAINT IF EXISTS tenants_plan_check;
ALTER TABLE public.tenants ADD CONSTRAINT tenants_plan_check
  CHECK (plan IN ('trial', 'start', 'plus', 'pro', 'enterprise'));

ALTER TABLE public.tenants DROP CONSTRAINT IF EXISTS tenants_billing_status_check;
ALTER TABLE public.tenants ADD CONSTRAINT tenants_billing_status_check
  CHECK (billing_status IN ('trialing', 'active', 'past_due', 'canceled'));

CREATE OR REPLACE FUNCTION public.plan_cmr_limit(p_plan text, p_bonus integer DEFAULT 0)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_plan
    WHEN 'trial' THEN 30
    WHEN 'start' THEN 300
    WHEN 'plus' THEN 1000
    WHEN 'pro' THEN 2500
    WHEN 'enterprise' THEN 999999
    ELSE 300
  END + greatest(0, coalesce(p_bonus, 0));
$$;

CREATE OR REPLACE FUNCTION public.plan_tractor_limit(p_plan text)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_plan
    WHEN 'trial' THEN 2
    WHEN 'start' THEN 1
    WHEN 'plus' THEN 3
    WHEN 'pro' THEN 10
    WHEN 'enterprise' THEN 999
    ELSE 1
  END;
$$;

CREATE OR REPLACE FUNCTION public.get_tenant_usage_snapshot(p_tenant_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan text;
  v_bonus integer;
  v_cmr_year bigint;
  v_cmr_total bigint;
  v_tractors bigint;
  v_users bigint;
BEGIN
  SELECT plan, bonus_cmr_credits INTO v_plan, v_bonus FROM public.tenants WHERE id = p_tenant_id;
  IF v_plan IS NULL THEN RETURN '{}'::jsonb; END IF;

  SELECT count(*) INTO v_cmr_year FROM public.ecmrs
  WHERE tenant_id = p_tenant_id AND created_at >= date_trunc('year', now() AT TIME ZONE 'UTC');

  SELECT count(*) INTO v_cmr_total FROM public.ecmrs WHERE tenant_id = p_tenant_id;

  SELECT count(DISTINCT truck_license_plate) INTO v_tractors FROM public.ecmrs
  WHERE tenant_id = p_tenant_id AND nullif(trim(truck_license_plate), '') IS NOT NULL
    AND created_at >= now() - interval '365 days';

  SELECT count(*) INTO v_users FROM public.tenant_memberships WHERE tenant_id = p_tenant_id;

  RETURN jsonb_build_object(
    'plan', v_plan,
    'cmr_count_year', v_cmr_year,
    'cmr_count_total', v_cmr_total,
    'cmr_limit_year', public.plan_cmr_limit(v_plan, v_bonus),
    'tractor_count', v_tractors,
    'tractor_limit', public.plan_tractor_limit(v_plan),
    'user_count', v_users,
    'bonus_cmr_credits', v_bonus
  );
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
  v_row public.tenants%ROWTYPE;
  v_snap jsonb;
BEGIN
  SELECT tenant_id INTO v_tenant FROM public.tenant_memberships WHERE user_id = auth.uid() LIMIT 1;
  IF v_tenant IS NULL THEN
    RETURN jsonb_build_object('plan', 'start', 'cmr_count_year', 0, 'cmr_limit_year', 300);
  END IF;
  SELECT * INTO v_row FROM public.tenants WHERE id = v_tenant;
  v_snap := public.get_tenant_usage_snapshot(v_tenant);
  RETURN v_snap || jsonb_build_object(
    'billing_status', v_row.billing_status,
    'billing_interval', v_row.billing_interval,
    'trial_ends_at', v_row.trial_ends_at,
    'suspended', v_row.suspended_at IS NOT NULL
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.check_tenant_can_create_ecmr(p_tenant_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid := p_tenant_id;
  v_plan text;
  v_bonus integer;
  v_cmr_year bigint;
  v_cmr_total bigint;
  v_limit integer;
BEGIN
  IF v_tenant IS NULL THEN
    SELECT tenant_id INTO v_tenant FROM public.tenant_memberships WHERE user_id = auth.uid() LIMIT 1;
  END IF;
  IF v_tenant IS NULL OR NOT (v_tenant IN (SELECT public.auth_user_tenant_ids())) THEN
    RAISE EXCEPTION 'Tenant not allowed';
  END IF;

  SELECT plan, bonus_cmr_credits, suspended_at INTO v_plan, v_bonus
  FROM public.tenants WHERE id = v_tenant;

  IF EXISTS (SELECT 1 FROM public.tenants WHERE id = v_tenant AND suspended_at IS NOT NULL) THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'suspended');
  END IF;

  v_limit := public.plan_cmr_limit(v_plan, v_bonus);

  IF v_plan = 'trial' THEN
    SELECT count(*) INTO v_cmr_total FROM public.ecmrs WHERE tenant_id = v_tenant;
    IF v_cmr_total >= v_limit THEN
      RETURN jsonb_build_object('allowed', false, 'reason', 'trial_cmr_cap', 'limit', v_limit);
    END IF;
    RETURN jsonb_build_object('allowed', true);
  END IF;

  SELECT count(*) INTO v_cmr_year FROM public.ecmrs
  WHERE tenant_id = v_tenant AND created_at >= date_trunc('year', now() AT TIME ZONE 'UTC');

  IF v_cmr_year >= v_limit THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'annual_cmr_cap', 'limit', v_limit);
  END IF;

  RETURN jsonb_build_object('allowed', true);
END;
$$;

CREATE TABLE IF NOT EXISTS public.platform_payment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE SET NULL,
  provider text NOT NULL DEFAULT 'manual',
  event_type text NOT NULL,
  amount_eur numeric(12, 2),
  status text NOT NULL,
  payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS platform_payment_events_created_idx ON public.platform_payment_events (created_at DESC);

ALTER TABLE public.platform_payment_events ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.integration_delivery_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE SET NULL,
  channel text NOT NULL,
  ecmr_id uuid REFERENCES public.ecmrs(id) ON DELETE SET NULL,
  status text NOT NULL,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS integration_delivery_log_created_idx ON public.integration_delivery_log (created_at DESC);

ALTER TABLE public.integration_delivery_log ENABLE ROW LEVEL SECURITY;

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
  IF EXISTS (SELECT 1 FROM public.tenant_memberships WHERE user_id = auth.uid()) THEN
    RAISE EXCEPTION 'User already belongs to a company';
  END IF;

  PERFORM public.ensure_profile();

  INSERT INTO public.tenants (name, plan, billing_status, trial_ends_at)
  VALUES (v_name, 'trial', 'trialing', now() + interval '30 days')
  RETURNING id INTO v_tenant_id;

  INSERT INTO public.tenant_memberships (tenant_id, user_id, role) VALUES (v_tenant_id, auth.uid(), 'owner');
  RETURN v_tenant_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_plan(p_plan text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  IF NOT public.auth_is_super_admin() THEN
    RAISE EXCEPTION 'Super admin required';
  END IF;
  RAISE EXCEPTION 'Use super_admin_update_tenant for plan changes';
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
  SELECT tm.tenant_id INTO v_tenant FROM public.tenant_memberships tm WHERE tm.user_id = auth.uid() LIMIT 1;
  IF v_tenant IS NULL THEN RAISE EXCEPTION 'No tenant membership'; END IF;
  IF NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['owner']::public.app_role[]) THEN
    RAISE EXCEPTION 'Owner role required';
  END IF;
  SELECT plan INTO v_plan FROM public.tenants WHERE id = v_tenant;
  IF p_mode IN ('gdpr_staging', 'webhook', 'manual') AND v_plan NOT IN ('pro', 'enterprise', 'trial') THEN
    RAISE EXCEPTION 'Archive mode requires Pro plan or higher';
  END IF;
  IF p_mode = 'webhook' AND coalesce(trim(p_webhook_url), '') = '' THEN
    RAISE EXCEPTION 'Webhook URL is required for webhook mode';
  END IF;
  INSERT INTO public.tenant_archive_settings (tenant_id, archive_mode, webhook_url, webhook_secret, staging_ttl_hours, updated_at)
  VALUES (v_tenant, p_mode, nullif(trim(p_webhook_url), ''),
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
  SELECT tm.tenant_id INTO v_tenant FROM public.tenant_memberships tm WHERE tm.user_id = auth.uid() LIMIT 1;
  IF v_tenant IS NULL THEN RAISE EXCEPTION 'No tenant membership'; END IF;
  IF NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['owner']::public.app_role[]) THEN
    RAISE EXCEPTION 'Owner role required';
  END IF;
  SELECT plan INTO v_plan FROM public.tenants WHERE id = v_tenant;
  IF coalesce(nullif(trim(p_peppol_endpoint_id), ''), '') <> '' AND v_plan NOT IN ('enterprise', 'trial') THEN
    RAISE EXCEPTION 'Peppol settings require Enterprise plan';
  END IF;
  INSERT INTO public.tenant_billing_settings (tenant_id, company_legal_name, company_vat, bookkeeping_email, peppol_endpoint_id, peppol_scheme, updated_at)
  VALUES (v_tenant, nullif(trim(p_company_legal_name), ''), nullif(trim(p_company_vat), ''),
    nullif(trim(p_bookkeeping_email), ''), nullif(trim(p_peppol_endpoint_id), ''),
    nullif(trim(coalesce(p_peppol_scheme, '0208')), ''), now())
  ON CONFLICT (tenant_id) DO UPDATE SET
    company_legal_name = EXCLUDED.company_legal_name,
    company_vat = EXCLUDED.company_vat,
    bookkeeping_email = EXCLUDED.bookkeeping_email,
    peppol_endpoint_id = EXCLUDED.peppol_endpoint_id,
    peppol_scheme = coalesce(EXCLUDED.peppol_scheme, tenant_billing_settings.peppol_scheme),
    updated_at = now();
  UPDATE public.tenants SET company_vat = nullif(trim(p_company_vat), '') WHERE id = v_tenant;
  RETURN public.get_tenant_billing_settings();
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
  IF p_calendar_enabled AND v_plan NOT IN ('pro', 'enterprise', 'trial') THEN
    RAISE EXCEPTION 'Google Calendar requires Pro plan or higher';
  END IF;
  INSERT INTO public.tenant_integration_settings (tenant_id, calendar_enabled, default_event_minutes, timezone, updated_at)
  VALUES (v_tenant, p_calendar_enabled, GREATEST(15, LEAST(COALESCE(p_default_event_minutes, 120), 480)),
    coalesce(nullif(trim(p_timezone), ''), 'Europe/Brussels'), now())
  ON CONFLICT (tenant_id) DO UPDATE SET
    calendar_enabled = EXCLUDED.calendar_enabled,
    default_event_minutes = EXCLUDED.default_event_minutes,
    timezone = EXCLUDED.timezone,
    updated_at = now();
  RETURN public.get_tenant_integration_settings();
END;
$$;

CREATE OR REPLACE FUNCTION public.log_integration_delivery(
  p_channel text,
  p_ecmr_id uuid,
  p_status text,
  p_error_message text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  SELECT tenant_id INTO v_tenant FROM public.tenant_memberships WHERE user_id = auth.uid() LIMIT 1;
  INSERT INTO public.integration_delivery_log (tenant_id, channel, ecmr_id, status, error_message)
  VALUES (v_tenant, p_channel, p_ecmr_id, p_status, nullif(trim(p_error_message), ''));
END;
$$;

GRANT EXECUTE ON FUNCTION public.log_integration_delivery(text, uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.super_admin_overview()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_mrr numeric := 0;
BEGIN
  IF NOT public.auth_is_super_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;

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
    'ecmr_total', (SELECT count(*) FROM public.ecmrs)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.super_admin_list_tenants(p_search text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rows jsonb;
BEGIN
  IF NOT public.auth_is_super_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;

  SELECT coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_rows
  FROM (
    SELECT
      ten.id,
      ten.name,
      ten.company_vat,
      ten.plan,
      ten.billing_status,
      ten.billing_interval,
      ten.trial_ends_at,
      ten.bonus_cmr_credits,
      ten.suspended_at,
      ten.created_at,
      (public.get_tenant_usage_snapshot(ten.id)) AS usage
    FROM public.tenants ten
    WHERE p_search IS NULL OR p_search = '' OR ten.name ILIKE '%' || p_search || '%'
    ORDER BY ten.created_at DESC
    LIMIT 200
  ) t;

  RETURN v_rows;
END;
$$;

CREATE OR REPLACE FUNCTION public.super_admin_update_tenant(
  p_tenant_id uuid,
  p_plan text DEFAULT NULL,
  p_billing_status text DEFAULT NULL,
  p_extend_trial_days integer DEFAULT NULL,
  p_bonus_cmr integer DEFAULT NULL,
  p_suspended boolean DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.auth_is_super_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;

  IF p_plan IS NOT NULL AND p_plan NOT IN ('trial', 'start', 'plus', 'pro', 'enterprise') THEN
    RAISE EXCEPTION 'Invalid plan';
  END IF;

  UPDATE public.tenants SET
    plan = coalesce(p_plan, plan),
    billing_status = coalesce(p_billing_status, billing_status),
    trial_ends_at = CASE
      WHEN p_extend_trial_days IS NOT NULL THEN coalesce(trial_ends_at, now()) + (p_extend_trial_days || ' days')::interval
      ELSE trial_ends_at
    END,
    bonus_cmr_credits = CASE
      WHEN p_bonus_cmr IS NOT NULL THEN bonus_cmr_credits + greatest(0, p_bonus_cmr)
      ELSE bonus_cmr_credits
    END,
    suspended_at = CASE
      WHEN p_suspended IS TRUE THEN now()
      WHEN p_suspended IS FALSE THEN NULL
      ELSE suspended_at
    END
  WHERE id = p_tenant_id;

  RETURN public.get_tenant_usage_snapshot(p_tenant_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.super_admin_recent_payments()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.auth_is_super_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(to_jsonb(p))
    FROM (
      SELECT id, tenant_id, provider, event_type, amount_eur, status, created_at
      FROM public.platform_payment_events ORDER BY created_at DESC LIMIT 50
    ) p
  ), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.super_admin_integration_failures()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.auth_is_super_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(to_jsonb(l))
    FROM (
      SELECT id, tenant_id, channel, ecmr_id, status, error_message, created_at
      FROM public.integration_delivery_log
      WHERE status <> 'ok'
      ORDER BY created_at DESC LIMIT 50
    ) l
  ), '[]'::jsonb);
END;
$$;

GRANT EXECUTE ON FUNCTION public.auth_is_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_tenant_usage_snapshot(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.check_tenant_can_create_ecmr(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.super_admin_overview() TO authenticated;
GRANT EXECUTE ON FUNCTION public.super_admin_list_tenants(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.super_admin_update_tenant(uuid, text, text, integer, integer, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.super_admin_recent_payments() TO authenticated;
GRANT EXECUTE ON FUNCTION public.super_admin_integration_failures() TO authenticated;