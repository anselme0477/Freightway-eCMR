/*
# Tenant roles: owner→admin, dispatcher→dispatch (company roles, not platform super-admin)
# Apply after prior migrations. Regenerated function bodies from migration history.
*/

ALTER TYPE public.app_role RENAME VALUE 'owner' TO 'admin';
ALTER TYPE public.app_role RENAME VALUE 'dispatcher' TO 'dispatch';

CREATE OR REPLACE FUNCTION public.next_official_cmr_number(p_tenant_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_year int := EXTRACT(YEAR FROM timezone('UTC', now()))::int;
  v_next int;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.auth_user_has_tenant_role(p_tenant_id, ARRAY['admin', 'dispatch']::public.app_role[]) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  INSERT INTO public.cmr_number_sequences (tenant_id, year, last_number)
  VALUES (p_tenant_id, v_year, 0)
  ON CONFLICT (tenant_id, year) DO NOTHING;

  UPDATE public.cmr_number_sequences
  SET last_number = last_number + 1
  WHERE tenant_id = p_tenant_id AND year = v_year
  RETURNING last_number INTO v_next;

  RETURN v_year::text || '-' || lpad(v_next::text, 5, '0');
END;
$$;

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
  VALUES (v_tenant_id, auth.uid(), 'admin', 'active');

  INSERT INTO public.tenant_archive_settings (tenant_id, archive_mode, staging_ttl_hours)
  VALUES (v_tenant_id, 'gdpr_staging', 48)
  ON CONFLICT (tenant_id) DO NOTHING;

  RETURN v_tenant_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.activate_ecmr(p_ecmr_id uuid)
RETURNS SETOF public.ecmrs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.ecmrs;
  v_number text;
BEGIN
  SELECT * INTO v_row FROM public.ecmrs WHERE id = p_ecmr_id FOR UPDATE;
  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'e-CMR not found';
  END IF;

  IF NOT public.auth_user_has_tenant_role(v_row.tenant_id, ARRAY['admin', 'dispatch']::public.app_role[]) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF v_row.immutable_at IS NOT NULL THEN
    RAISE EXCEPTION 'e-CMR is immutable';
  END IF;

  IF v_row.official_cmr_number IS NOT NULL THEN
    RETURN NEXT v_row;
    RETURN;
  END IF;

  v_number := public.next_official_cmr_number(v_row.tenant_id);

  UPDATE public.ecmrs
  SET official_cmr_number = v_number,
      activated_at = now(),
      updated_at = now()
  WHERE id = p_ecmr_id
  RETURNING * INTO v_row;

  RETURN NEXT v_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.save_ecmr_signature(
  p_ecmr_id uuid,
  p_role text,
  p_signature jsonb,
  p_location_lat double precision,
  p_location_lng double precision
)
RETURNS SETOF public.ecmrs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.ecmrs;
  v_signature text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_row FROM public.ecmrs WHERE id = p_ecmr_id;
  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'e-CMR not found';
  END IF;

  IF NOT public.auth_user_has_tenant_role(
    v_row.tenant_id,
    ARRAY['admin', 'dispatch', 'driver']::public.app_role[]
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF v_row.immutable_at IS NOT NULL THEN
    RAISE EXCEPTION 'e-CMR is immutable';
  END IF;

  IF p_role NOT IN ('shipper', 'carrier', 'consignee') THEN
    RAISE EXCEPTION 'Invalid signature role';
  END IF;

  IF jsonb_typeof(p_signature) <> 'object' THEN
    RAISE EXCEPTION 'Invalid signature payload';
  END IF;

  v_signature := p_signature::text;

  IF p_role = 'shipper' THEN
    UPDATE public.ecmrs
    SET signature_shipper = v_signature,
        location_lat = COALESCE(p_location_lat, location_lat),
        location_lng = COALESCE(p_location_lng, location_lng),
        updated_at = now()
    WHERE id = p_ecmr_id AND signature_shipper IS NULL
    RETURNING * INTO v_row;
  ELSIF p_role = 'carrier' THEN
    UPDATE public.ecmrs
    SET signature_carrier = v_signature,
        location_lat = COALESCE(p_location_lat, location_lat),
        location_lng = COALESCE(p_location_lng, location_lng),
        updated_at = now()
    WHERE id = p_ecmr_id AND signature_carrier IS NULL
    RETURNING * INTO v_row;
  ELSE
    UPDATE public.ecmrs
    SET signature_consignee = v_signature,
        location_lat = COALESCE(p_location_lat, location_lat),
        location_lng = COALESCE(p_location_lng, location_lng),
        updated_at = now()
    WHERE id = p_ecmr_id AND signature_consignee IS NULL
    RETURNING * INTO v_row;
  END IF;

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'e-CMR not found or signature already saved';
  END IF;

  IF v_row.signature_shipper IS NOT NULL
    AND v_row.signature_carrier IS NOT NULL
    AND v_row.signature_consignee IS NOT NULL THEN
    UPDATE public.ecmrs
    SET status = 'Completed',
        immutable_at = COALESCE(immutable_at, now()),
        updated_at = now()
    WHERE id = p_ecmr_id
    RETURNING * INTO v_row;
  END IF;

  RETURN NEXT v_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.approve_ecmr(p_ecmr_id uuid)
RETURNS SETOF public.ecmrs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.ecmrs;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_row FROM public.ecmrs WHERE id = p_ecmr_id;
  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'e-CMR not found';
  END IF;

  IF NOT public.auth_user_has_tenant_role(
    v_row.tenant_id,
    ARRAY['admin', 'dispatch']::public.app_role[]
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF v_row.immutable_at IS NOT NULL THEN
    RAISE EXCEPTION 'e-CMR is immutable';
  END IF;

  UPDATE public.ecmrs
  SET approved_at = COALESCE(approved_at, now()), updated_at = now()
  WHERE id = p_ecmr_id
  RETURNING * INTO v_row;

  RETURN NEXT v_row;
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
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_plan NOT IN ('starter', 'professional', 'enterprise') THEN
    RAISE EXCEPTION 'Invalid plan';
  END IF;

  SELECT tenant_id INTO v_tenant
  FROM public.tenant_memberships
  WHERE user_id = auth.uid() AND role = 'admin'
  LIMIT 1;

  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'Only an admin can change the plan';
  END IF;

  UPDATE public.tenants SET plan = p_plan WHERE id = v_tenant;
END;
$$;

CREATE OR REPLACE FUNCTION public.duplicate_ecmr(p_ecmr_id uuid)
RETURNS SETOF public.ecmrs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_src public.ecmrs;
  v_row public.ecmrs;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_src FROM public.ecmrs WHERE id = p_ecmr_id;
  IF v_src.id IS NULL THEN
    RAISE EXCEPTION 'e-CMR not found';
  END IF;

  IF NOT public.auth_user_has_tenant_role(
    v_src.tenant_id,
    ARRAY['admin', 'dispatch']::public.app_role[]
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  INSERT INTO public.ecmrs (
    tenant_id,
    reference_number,
    truck_license_plate,
    trailer_license_plate,
    driver_name,
    status,
    cargo_details,
    legal_data
  )
  VALUES (
    v_src.tenant_id,
    v_src.reference_number || '-COPY',
    v_src.truck_license_plate,
    v_src.trailer_license_plate,
    v_src.driver_name,
    'Draft',
    v_src.cargo_details,
    v_src.legal_data
  )
  RETURNING * INTO v_row;

  RETURN NEXT v_row;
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
  IF NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['admin']::public.app_role[]) THEN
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
    v_tenant, ARRAY['admin', 'dispatch']::public.app_role[]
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
    v_tenant, ARRAY['admin', 'dispatch']::public.app_role[]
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

  IF NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['admin', 'dispatch']::public.app_role[]) THEN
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
BEGIN
  SELECT tm.tenant_id INTO v_tenant
  FROM public.tenant_memberships tm
  WHERE tm.user_id = auth.uid()
  LIMIT 1;

  IF v_tenant IS NULL THEN RAISE EXCEPTION 'No tenant membership'; END IF;

  IF NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['admin']::public.app_role[]) THEN
    RAISE EXCEPTION 'Only admins can update billing settings';
  END IF;

  INSERT INTO public.tenant_billing_settings (
    tenant_id, company_legal_name, company_vat, bookkeeping_email, peppol_endpoint_id, peppol_scheme, updated_at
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
    v_tenant, ARRAY['admin', 'dispatch']::public.app_role[]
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
  IF NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['admin']::public.app_role[]) THEN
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

CREATE OR REPLACE FUNCTION public.list_tenant_drivers()
RETURNS TABLE (user_id uuid, email text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  v_tenant := public.get_my_dispatch_tenant_id();
  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'Only dispatch can list drivers';
  END IF;

  RETURN QUERY
  SELECT m.user_id, u.email::text
  FROM public.tenant_memberships m
  JOIN auth.users u ON u.id = m.user_id
  WHERE m.tenant_id = v_tenant
    AND m.role = 'driver'
    AND m.status = 'active'
    AND m.revoked_at IS NULL
  ORDER BY u.email;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_ecmr_driver_assignment(p_ecmr_id uuid)
RETURNS TABLE (
  driver_user_id uuid,
  driver_email text,
  assigned_at timestamptz,
  duty_completed_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  SELECT e.tenant_id INTO v_tenant FROM public.ecmrs e WHERE e.id = p_ecmr_id;
  IF v_tenant IS NULL OR NOT public.auth_user_has_tenant_role(
    v_tenant,
    ARRAY['admin', 'dispatch']::public.app_role[]
  ) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  RETURN QUERY
  SELECT a.driver_user_id, u.email::text, a.assigned_at, a.duty_completed_at
  FROM public.ecmr_driver_assignments a
  JOIN auth.users u ON u.id = a.driver_user_id
  WHERE a.ecmr_id = p_ecmr_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.assign_ecmr_to_driver(p_ecmr_id uuid, p_driver_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_active int;
BEGIN
  SELECT tenant_id INTO v_tenant FROM public.ecmrs WHERE id = p_ecmr_id;
  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'e-CMR not found';
  END IF;

  IF NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['admin', 'dispatch']::public.app_role[]) THEN
    RAISE EXCEPTION 'Only dispatch can assign drivers';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_memberships m
    WHERE m.tenant_id = v_tenant
      AND m.user_id = p_driver_user_id
      AND m.role = 'driver'
      AND m.status = 'active'
      AND m.revoked_at IS NULL
  ) THEN
    RAISE EXCEPTION 'User is not an active driver in this company (check Team and that this CMR belongs to your workspace)';
  END IF;

  v_active := public.count_active_driver_assignments(p_driver_user_id, p_ecmr_id);
  IF v_active >= 5 THEN
    RAISE EXCEPTION 'This driver already has 5 active assignments. Complete or reassign one first.';
  END IF;

  INSERT INTO public.ecmr_driver_assignments (tenant_id, ecmr_id, driver_user_id, assigned_by, duty_completed_at)
  VALUES (v_tenant, p_ecmr_id, p_driver_user_id, auth.uid(), NULL)
  ON CONFLICT (ecmr_id) DO UPDATE
  SET driver_user_id = EXCLUDED.driver_user_id,
      assigned_by = EXCLUDED.assigned_by,
      assigned_at = now(),
      duty_completed_at = NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.rotate_driver_join_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_tenant uuid;
  v_plain text;
  v_hash text;
  v_try int := 0;
BEGIN
  SELECT tenant_id INTO v_tenant
  FROM public.tenant_memberships
  WHERE user_id = auth.uid() AND status = 'active' AND revoked_at IS NULL
  ORDER BY created_at ASC
  LIMIT 1;

  IF v_tenant IS NULL OR NOT public.auth_user_has_tenant_role(
    v_tenant, ARRAY['admin', 'dispatch']::public.app_role[]
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE public.tenant_join_codes
  SET revoked_at = now()
  WHERE tenant_id = v_tenant AND role = 'driver' AND revoked_at IS NULL;

  LOOP
    v_try := v_try + 1;
    IF v_try > 20 THEN
      RAISE EXCEPTION 'Could not generate join code';
    END IF;
    v_plain := public.generate_join_code_plain();
    v_hash := public.hash_join_code(v_plain);
    BEGIN
      INSERT INTO public.tenant_join_codes (tenant_id, role, code_hash, created_by, expires_at)
      VALUES (v_tenant, 'driver', v_hash, auth.uid(), now() + interval '365 days');
      RETURN v_plain;
    EXCEPTION WHEN unique_violation THEN
      CONTINUE;
    END;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_reset_driver_pin(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  SELECT tenant_id INTO v_tenant
  FROM public.tenant_memberships
  WHERE user_id = auth.uid() AND status = 'active' AND revoked_at IS NULL
  LIMIT 1;

  IF v_tenant IS NULL OR NOT public.auth_user_has_tenant_role(
    v_tenant, ARRAY['admin', 'dispatch']::public.app_role[]
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_memberships m
    WHERE m.tenant_id = v_tenant
      AND m.user_id = p_user_id
      AND m.role = 'driver'
      AND m.status = 'active'
      AND m.revoked_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Driver not found in your company';
  END IF;

  INSERT INTO public.driver_credentials (user_id, pin_hash, pin_failed_attempts, pin_locked_until, must_set_pin)
  VALUES (p_user_id, NULL, 0, NULL, true)
  ON CONFLICT (user_id) DO UPDATE
  SET pin_hash = NULL,
      pin_failed_attempts = 0,
      pin_locked_until = NULL,
      must_set_pin = true,
      updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.list_tenant_members()
RETURNS TABLE (
  user_id uuid,
  email text,
  role public.app_role,
  status text,
  joined_at timestamptz,
  revoked_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  SELECT tenant_id INTO v_tenant
  FROM public.tenant_memberships
  WHERE user_id = auth.uid() AND status = 'active' AND revoked_at IS NULL
  LIMIT 1;

  IF v_tenant IS NULL OR NOT public.auth_user_has_tenant_role(
    v_tenant, ARRAY['admin', 'dispatch']::public.app_role[]
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
  SELECT m.user_id, u.email::text, m.role, m.status, m.created_at, m.revoked_at
  FROM public.tenant_memberships m
  JOIN auth.users u ON u.id = m.user_id
  WHERE m.tenant_id = v_tenant
  ORDER BY m.status ASC, m.created_at ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_tenant_member(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_target_role public.app_role;
  v_admin_count int;
BEGIN
  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Use another admin to remove your access';
  END IF;

  SELECT tenant_id INTO v_tenant
  FROM public.tenant_memberships
  WHERE user_id = auth.uid() AND status = 'active' AND revoked_at IS NULL
  LIMIT 1;

  IF v_tenant IS NULL OR NOT public.auth_user_has_tenant_role(
    v_tenant, ARRAY['admin', 'dispatch']::public.app_role[]
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT m.role INTO v_target_role
  FROM public.tenant_memberships m
  WHERE m.tenant_id = v_tenant
    AND m.user_id = p_user_id
    AND m.status = 'active'
    AND m.revoked_at IS NULL;

  IF v_target_role IS NULL THEN
    RAISE EXCEPTION 'Member not found or already revoked';
  END IF;

  IF v_target_role = 'admin' THEN
    SELECT count(*)::int INTO v_admin_count
    FROM public.tenant_memberships m
    WHERE m.tenant_id = v_tenant
      AND m.role = 'admin'
      AND m.status = 'active'
      AND m.revoked_at IS NULL;
    IF v_admin_count <= 1 THEN
      RAISE EXCEPTION 'Cannot remove the last admin';
    END IF;
  END IF;

  UPDATE public.tenant_memberships
  SET status = 'revoked', revoked_at = now(), revoked_by = auth.uid()
  WHERE tenant_id = v_tenant AND user_id = p_user_id AND status = 'active';

  UPDATE public.ecmr_driver_assignments a
  SET duty_completed_at = now()
  FROM public.ecmrs e
  WHERE a.driver_user_id = p_user_id
    AND a.duty_completed_at IS NULL
    AND e.id = a.ecmr_id
    AND e.tenant_id = v_tenant;

  UPDATE public.driver_credentials
  SET pin_failed_attempts = 0,
      pin_locked_until = now() + interval '100 years',
      must_set_pin = true,
      updated_at = now()
  WHERE user_id = p_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_app_context()
RETURNS TABLE (tenant_id uuid, role public.app_role)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.tenant_id, m.role
  FROM public.tenant_memberships m
  WHERE m.user_id = auth.uid()
    AND m.status = 'active'
    AND m.revoked_at IS NULL
  ORDER BY
    CASE m.role
      WHEN 'driver' THEN 0
      WHEN 'dispatch' THEN 1
      WHEN 'admin' THEN 2
      ELSE 3
    END,
    m.created_at DESC
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.admin_add_driver_invite(p_email text, p_display_name text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_tenant uuid;
  v_email text;
  v_name text;
  v_id uuid;
  v_user_id uuid;
BEGIN
  SELECT tenant_id INTO v_tenant
  FROM public.tenant_memberships
  WHERE user_id = auth.uid() AND status = 'active' AND revoked_at IS NULL
  LIMIT 1;

  IF v_tenant IS NULL OR NOT public.auth_user_has_tenant_role(
    v_tenant, ARRAY['admin', 'dispatch']::public.app_role[]
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  v_email := public.normalize_invite_email(p_email);
  v_name := trim(p_display_name);

  IF v_email IS NULL OR position('@' in v_email) < 2 THEN
    RAISE EXCEPTION 'Valid work email is required';
  END IF;

  IF v_name IS NULL OR length(v_name) < 2 THEN
    RAISE EXCEPTION 'Driver name is required';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.tenant_driver_invites i
    WHERE i.tenant_id = v_tenant AND lower(i.email) = v_email AND i.status = 'pending'
  ) THEN
    RAISE EXCEPTION 'This email is already invited';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.tenant_memberships m
    JOIN auth.users u ON u.id = m.user_id
    WHERE m.tenant_id = v_tenant
      AND lower(u.email::text) = v_email
      AND m.role = 'driver'
      AND m.status = 'active'
      AND m.revoked_at IS NULL
  ) THEN
    RAISE EXCEPTION 'A driver with this email is already active';
  END IF;

  INSERT INTO public.tenant_driver_invites (tenant_id, email, display_name, created_by)
  VALUES (v_tenant, v_email, v_name, auth.uid())
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_import_driver_invites(p_rows jsonb)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_row jsonb;
  v_email text;
  v_name text;
  v_count int := 0;
BEGIN
  SELECT tenant_id INTO v_tenant
  FROM public.tenant_memberships
  WHERE user_id = auth.uid() AND status = 'active' AND revoked_at IS NULL
  LIMIT 1;

  IF v_tenant IS NULL OR NOT public.auth_user_has_tenant_role(
    v_tenant, ARRAY['admin', 'dispatch']::public.app_role[]
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' THEN
    RAISE EXCEPTION 'Expected a JSON array';
  END IF;

  FOR v_row IN SELECT value FROM jsonb_array_elements(p_rows)
  LOOP
    v_email := public.normalize_invite_email(v_row->>'email');
    v_name := trim(coalesce(v_row->>'display_name', v_row->>'name', ''));
    IF v_email IS NULL OR position('@' in v_email) < 2 OR length(v_name) < 2 THEN
      CONTINUE;
    END IF;
    BEGIN
      PERFORM public.admin_add_driver_invite(v_email, v_name);
      v_count := v_count + 1;
    EXCEPTION
      WHEN OTHERS THEN
        CONTINUE;
    END;
  END LOOP;

  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_cancel_driver_invite(p_invite_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  SELECT tenant_id INTO v_tenant
  FROM public.tenant_memberships
  WHERE user_id = auth.uid() AND status = 'active' AND revoked_at IS NULL
  LIMIT 1;

  IF v_tenant IS NULL OR NOT public.auth_user_has_tenant_role(
    v_tenant, ARRAY['admin', 'dispatch']::public.app_role[]
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE public.tenant_driver_invites
  SET status = 'canceled', canceled_at = now(), canceled_by = auth.uid()
  WHERE id = p_invite_id
    AND tenant_id = v_tenant
    AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invite not found or already processed';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_driver_invites()
RETURNS TABLE (
  invite_id uuid,
  email text,
  display_name text,
  status text,
  created_at timestamptz,
  accepted_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  SELECT tenant_id INTO v_tenant
  FROM public.tenant_memberships
  WHERE user_id = auth.uid() AND status = 'active' AND revoked_at IS NULL
  LIMIT 1;

  IF v_tenant IS NULL OR NOT public.auth_user_has_tenant_role(
    v_tenant, ARRAY['admin', 'dispatch']::public.app_role[]
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
  SELECT i.id, i.email, i.display_name, i.status, i.created_at, i.accepted_at
  FROM public.tenant_driver_invites i
  WHERE i.tenant_id = v_tenant
    AND i.status IN ('pending', 'accepted')
  ORDER BY
    CASE i.status WHEN 'pending' THEN 0 ELSE 1 END,
    i.created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_dispatch_tenant_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.tenant_id
  FROM public.tenant_memberships m
  WHERE m.user_id = auth.uid()
    AND m.status = 'active'
    AND m.revoked_at IS NULL
    AND m.role IN ('admin', 'dispatch')
  ORDER BY
    CASE m.role WHEN 'admin' THEN 0 WHEN 'dispatch' THEN 1 ELSE 2 END,
    m.created_at DESC
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.list_my_platform_invoices()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_rows jsonb;
BEGIN
  SELECT tm.tenant_id INTO v_tenant
  FROM public.tenant_memberships tm
  WHERE tm.user_id = auth.uid()
  LIMIT 1;

  IF v_tenant IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  IF NOT public.auth_user_has_tenant_role(
    v_tenant,
    ARRAY['admin', 'dispatch']::public.app_role[]
  ) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC), '[]'::jsonb)
  INTO v_rows
  FROM (
    SELECT
      i.id,
      i.stripe_invoice_id,
      i.plan,
      i.billing_interval,
      i.amount_excl_eur,
      i.amount_incl_eur,
      i.vat_amount_eur,
      i.currency,
      i.ubl_storage_path IS NOT NULL AS has_ubl,
      i.peppol_status,
      i.created_at
    FROM public.platform_subscription_invoices i
    WHERE i.tenant_id = v_tenant
    ORDER BY i.created_at DESC
    LIMIT 24
  ) r;

  RETURN v_rows;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_platform_invoice_ubl_download(p_invoice_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_path text;
BEGIN
  SELECT tm.tenant_id INTO v_tenant
  FROM public.tenant_memberships tm
  WHERE tm.user_id = auth.uid()
  LIMIT 1;

  IF v_tenant IS NULL THEN RAISE EXCEPTION 'Not allowed'; END IF;

  IF NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['admin']::public.app_role[]) THEN
    RAISE EXCEPTION 'Only admins can download platform invoices';
  END IF;

  SELECT i.ubl_storage_path INTO v_path
  FROM public.platform_subscription_invoices i
  WHERE i.id = p_invoice_id AND i.tenant_id = v_tenant;

  IF v_path IS NULL OR v_path = '' THEN
    RAISE EXCEPTION 'UBL not available for this invoice';
  END IF;

  RETURN jsonb_build_object('path', v_path);
END;
$$;

CREATE OR REPLACE FUNCTION public.seal_ecmr_for_roadside(
  p_ecmr_id uuid,
  p_seal_export_hash text DEFAULT NULL,
  p_reset_roadside boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_row public.ecmrs;
  v_hash text;
  v_first_seal boolean;
  v_code text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_row FROM public.ecmrs WHERE id = p_ecmr_id;
  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'e-CMR not found';
  END IF;

  IF NOT public.auth_user_has_tenant_role(v_row.tenant_id, ARRAY['admin', 'dispatch']::public.app_role[]) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  v_hash := lower(trim(coalesce(p_seal_export_hash, v_row.export_hash, '')));
  IF length(v_hash) >= 64 THEN
    v_hash := left(v_hash, 64);
  ELSE
    v_hash := NULL;
  END IF;

  v_first_seal := v_row.sealed_at IS NULL;

  IF v_first_seal THEN
    UPDATE public.ecmrs
    SET sealed_at = now(),
        roadside_visible_until = now() + interval '48 hours',
        seal_export_hash = coalesce(v_hash, seal_export_hash),
        updated_at = now()
    WHERE id = p_ecmr_id
    RETURNING * INTO v_row;
  ELSE
    UPDATE public.ecmrs
    SET seal_export_hash = coalesce(v_hash, seal_export_hash),
        roadside_visible_until = CASE
          WHEN p_reset_roadside THEN greatest(coalesce(roadside_visible_until, now()), now() + interval '48 hours')
          ELSE roadside_visible_until
        END,
        updated_at = now()
    WHERE id = p_ecmr_id
    RETURNING * INTO v_row;
  END IF;

  v_code := public.ensure_ecmr_verification_code(p_ecmr_id);
  SELECT * INTO v_row FROM public.ecmrs WHERE id = p_ecmr_id;

  IF v_first_seal THEN
    PERFORM public.log_ecmr_audit_event(
      v_row.tenant_id,
      v_row.id,
      v_row.reference_number,
      'sealed',
      NULL,
      NULL,
      NULL,
      NULL,
      now()
    );
  END IF;

  RETURN jsonb_build_object(
    'sealed_at', v_row.sealed_at,
    'roadside_visible_until', v_row.roadside_visible_until,
    'seal_export_hash', v_row.seal_export_hash,
    'verification_code', v_row.verification_code
  );
END;
$$;

-- ---------- RLS: office dispatch vs company admin ----------
DROP POLICY IF EXISTS "tenant_insert_ecmrs" ON public.ecmrs;
CREATE POLICY "tenant_insert_ecmrs" ON public.ecmrs
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id IN (SELECT public.auth_user_tenant_ids())
    AND public.auth_user_has_tenant_role(
      tenant_id,
      ARRAY['admin', 'dispatch', 'driver']::public.app_role[]
    )
  );

-- ---------- CMR attribution ----------
ALTER TABLE public.ecmrs
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.ecmrs_set_created_by()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.created_by IS NULL THEN
    NEW.created_by := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS ecmrs_set_created_by_trg ON public.ecmrs;
CREATE TRIGGER ecmrs_set_created_by_trg
  BEFORE INSERT ON public.ecmrs
  FOR EACH ROW
  EXECUTE FUNCTION public.ecmrs_set_created_by();

ALTER TABLE public.ecmr_audit_logs
  ADD COLUMN IF NOT EXISTS actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.ecmr_audit_logs DROP CONSTRAINT IF EXISTS ecmr_audit_logs_event_check;
ALTER TABLE public.ecmr_audit_logs ADD CONSTRAINT ecmr_audit_logs_event_check CHECK (
  event IN (
    'submission',
    'arrived_loading',
    'arrived_unloading',
    'signature',
    'sealed',
    'created',
    'assigned',
    'status_changed'
  )
);

CREATE OR REPLACE FUNCTION public.log_ecmr_audit_event(
  p_tenant_id uuid,
  p_ecmr_id uuid,
  p_reference_number text,
  p_event text,
  p_role text,
  p_latitude double precision,
  p_longitude double precision,
  p_accuracy_m double precision,
  p_captured_at timestamptz,
  p_user_agent text DEFAULT NULL,
  p_device_id text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_payload jsonb;
  v_payload_hash text;
  v_prev_chain text;
  v_chain_hash text;
  v_ip text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_tenant_id IS NULL OR NOT (p_tenant_id IN (SELECT public.auth_user_tenant_ids())) THEN
    RAISE EXCEPTION 'Not authorized for tenant';
  END IF;

  IF p_event NOT IN (
    'submission',
    'arrived_loading',
    'arrived_unloading',
    'signature',
    'sealed',
    'created',
    'assigned',
    'status_changed'
  ) THEN
    RAISE EXCEPTION 'Invalid audit event';
  END IF;

  v_payload := jsonb_build_object(
    'tenant_id', p_tenant_id,
    'ecmr_id', p_ecmr_id,
    'reference_number', p_reference_number,
    'event', p_event,
    'role', p_role,
    'latitude', p_latitude,
    'longitude', p_longitude,
    'accuracy_m', p_accuracy_m,
    'captured_at', p_captured_at,
    'actor_user_id', auth.uid(),
    'user_agent', coalesce(p_user_agent, ''),
    'device_id', coalesce(p_device_id, '')
  );

  v_payload_hash := encode(digest(v_payload::text, 'sha256'), 'hex');

  SELECT chain_hash INTO v_prev_chain
  FROM public.ecmr_audit_logs
  WHERE ecmr_id = p_ecmr_id
  ORDER BY captured_at DESC, created_at DESC
  LIMIT 1;

  v_chain_hash := encode(digest(coalesce(v_prev_chain, '') || v_payload_hash, 'sha256'), 'hex');
  v_ip := public.request_client_ip();

  INSERT INTO public.ecmr_audit_logs (
    tenant_id,
    ecmr_id,
    reference_number,
    event,
    role,
    latitude,
    longitude,
    accuracy_m,
    captured_at,
    payload_hash,
    chain_hash,
    user_agent,
    device_id,
    client_ip,
    actor_user_id
  )
  VALUES (
    p_tenant_id,
    p_ecmr_id,
    p_reference_number,
    p_event,
    p_role,
    p_latitude,
    p_longitude,
    p_accuracy_m,
    p_captured_at,
    v_payload_hash,
    v_chain_hash,
    left(coalesce(p_user_agent, ''), 512),
    left(coalesce(p_device_id, ''), 128),
    v_ip,
    auth.uid()
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.ecmr_after_insert_audit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.log_ecmr_audit_event(
    NEW.tenant_id,
    NEW.id,
    NEW.reference_number,
    'created',
    NULL,
    NULL,
    NULL,
    NULL,
    now()
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS ecmr_after_insert_audit_trg ON public.ecmrs;
CREATE TRIGGER ecmr_after_insert_audit_trg
  AFTER INSERT ON public.ecmrs
  FOR EACH ROW
  EXECUTE FUNCTION public.ecmr_after_insert_audit();

-- Team roster: admins see everyone; dispatch sees drivers only (for PIN / revoke).
CREATE OR REPLACE FUNCTION public.list_tenant_members()
RETURNS TABLE (
  user_id uuid,
  email text,
  role public.app_role,
  status text,
  joined_at timestamptz,
  revoked_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_tenant uuid;
  v_is_admin boolean;
BEGIN
  v_tenant := public.get_my_dispatch_tenant_id();
  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  v_is_admin := public.auth_user_has_tenant_role(v_tenant, ARRAY['admin']::public.app_role[]);
  IF NOT v_is_admin
    AND NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['dispatch']::public.app_role[]) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
  SELECT m.user_id, u.email::text, m.role, m.status, m.created_at, m.revoked_at
  FROM public.tenant_memberships m
  JOIN auth.users u ON u.id = m.user_id
  WHERE m.tenant_id = v_tenant
    AND (v_is_admin OR m.role = 'driver')
  ORDER BY m.status ASC, m.created_at ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_tenant_member(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_target_role public.app_role;
  v_admin_count int;
  v_actor_role public.app_role;
BEGIN
  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Use another admin to remove your access';
  END IF;

  v_tenant := public.get_my_dispatch_tenant_id();
  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT m.role INTO v_actor_role
  FROM public.tenant_memberships m
  WHERE m.tenant_id = v_tenant AND m.user_id = auth.uid() AND m.status = 'active' AND m.revoked_at IS NULL;

  IF v_actor_role IS NULL THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT m.role INTO v_target_role
  FROM public.tenant_memberships m
  WHERE m.tenant_id = v_tenant
    AND m.user_id = p_user_id
    AND m.status = 'active'
    AND m.revoked_at IS NULL;

  IF v_target_role IS NULL THEN
    RAISE EXCEPTION 'Member not found or already revoked';
  END IF;

  IF v_actor_role = 'dispatch' THEN
    IF v_target_role <> 'driver' THEN
      RAISE EXCEPTION 'Dispatch can only revoke drivers';
    END IF;
  ELSIF v_actor_role = 'admin' THEN
    NULL;
  ELSE
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF v_target_role = 'admin' THEN
    SELECT count(*)::int INTO v_admin_count
    FROM public.tenant_memberships m
    WHERE m.tenant_id = v_tenant
      AND m.role = 'admin'
      AND m.status = 'active'
      AND m.revoked_at IS NULL;
    IF v_admin_count <= 1 THEN
      RAISE EXCEPTION 'Cannot remove the last admin';
    END IF;
  END IF;

  UPDATE public.tenant_memberships
  SET status = 'revoked', revoked_at = now(), revoked_by = auth.uid()
  WHERE tenant_id = v_tenant AND user_id = p_user_id AND status = 'active';

  IF v_target_role = 'driver' THEN
    UPDATE public.ecmr_driver_assignments a
    SET duty_completed_at = now()
    FROM public.ecmrs e
    WHERE a.driver_user_id = p_user_id
      AND a.duty_completed_at IS NULL
      AND e.id = a.ecmr_id
      AND e.tenant_id = v_tenant;

    UPDATE public.driver_credentials
    SET pin_failed_attempts = 0,
        pin_locked_until = now() + interval '100 years',
        must_set_pin = true,
        updated_at = now()
    WHERE user_id = p_user_id;
  END IF;
END;
$$;

-- Office staff invites (dispatch / admin) — consumed after office sign-in
CREATE TABLE IF NOT EXISTS public.tenant_office_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  email text NOT NULL,
  role public.app_role NOT NULL CHECK (role IN ('dispatch', 'admin')),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'canceled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  canceled_at timestamptz,
  canceled_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  accepted_at timestamptz,
  accepted_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS tenant_office_invites_pending_email_idx
  ON public.tenant_office_invites (tenant_id, lower(email))
  WHERE status = 'pending';

ALTER TABLE public.tenant_office_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tenant_office_invites FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_add_office_invite(p_email text, p_role public.app_role)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_tenant uuid;
  v_email text;
  v_id uuid;
BEGIN
  v_tenant := public.get_my_dispatch_tenant_id();
  IF v_tenant IS NULL OR NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['admin']::public.app_role[]) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF p_role NOT IN ('dispatch', 'admin') THEN
    RAISE EXCEPTION 'Role must be dispatch or admin';
  END IF;

  v_email := public.normalize_invite_email(p_email);
  IF v_email IS NULL OR position('@' in v_email) < 2 THEN
    RAISE EXCEPTION 'Valid work email is required';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.tenant_memberships m
    JOIN auth.users u ON u.id = m.user_id
    WHERE m.tenant_id = v_tenant
      AND lower(u.email::text) = v_email
      AND m.status = 'active'
      AND m.revoked_at IS NULL
  ) THEN
    RAISE EXCEPTION 'This email already has access';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.tenant_office_invites i
    WHERE i.tenant_id = v_tenant AND lower(i.email) = v_email AND i.status = 'pending'
  ) THEN
    RAISE EXCEPTION 'This email is already invited';
  END IF;

  INSERT INTO public.tenant_office_invites (tenant_id, email, role, created_by)
  VALUES (v_tenant, v_email, p_role, auth.uid())
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_cancel_office_invite(p_invite_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  v_tenant := public.get_my_dispatch_tenant_id();
  IF v_tenant IS NULL OR NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['admin']::public.app_role[]) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE public.tenant_office_invites
  SET status = 'canceled', canceled_at = now(), canceled_by = auth.uid()
  WHERE id = p_invite_id AND tenant_id = v_tenant AND status = 'pending';
END;
$$;

CREATE OR REPLACE FUNCTION public.list_office_invites()
RETURNS TABLE (
  invite_id uuid,
  email text,
  role public.app_role,
  status text,
  created_at timestamptz,
  accepted_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  v_tenant := public.get_my_dispatch_tenant_id();
  IF v_tenant IS NULL OR NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['admin']::public.app_role[]) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
  SELECT i.id, i.email, i.role, i.status, i.created_at, i.accepted_at
  FROM public.tenant_office_invites i
  WHERE i.tenant_id = v_tenant AND i.status IN ('pending', 'accepted')
  ORDER BY CASE i.status WHEN 'pending' THEN 0 ELSE 1 END, i.created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.try_accept_office_invite()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_email text;
  v_inv public.tenant_office_invites%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF public.user_has_active_membership() THEN
  RETURN NULL;
  END IF;

  SELECT lower(u.email::text) INTO v_email FROM auth.users u WHERE u.id = auth.uid();
  IF v_email IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_inv
  FROM public.tenant_office_invites i
  WHERE lower(i.email) = v_email AND i.status = 'pending'
  ORDER BY i.created_at DESC
  LIMIT 1;

  IF v_inv.id IS NULL THEN
    RETURN NULL;
  END IF;

  PERFORM public.ensure_profile();

  INSERT INTO public.tenant_memberships (tenant_id, user_id, role, status)
  VALUES (v_inv.tenant_id, auth.uid(), v_inv.role, 'active');

  UPDATE public.tenant_office_invites
  SET status = 'accepted', accepted_at = now(), accepted_user_id = auth.uid()
  WHERE id = v_inv.id;

  RETURN v_inv.tenant_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_member_role(p_user_id uuid, p_role public.app_role)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_admin_count int;
  v_current public.app_role;
BEGIN
  v_tenant := public.get_my_dispatch_tenant_id();
  IF v_tenant IS NULL OR NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['admin']::public.app_role[]) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF p_role NOT IN ('admin', 'dispatch', 'driver') THEN
    RAISE EXCEPTION 'Invalid role';
  END IF;

  IF p_user_id = auth.uid() AND p_role <> 'admin' THEN
    SELECT count(*)::int INTO v_admin_count
    FROM public.tenant_memberships m
    WHERE m.tenant_id = v_tenant AND m.role = 'admin' AND m.status = 'active' AND m.revoked_at IS NULL;
    IF v_admin_count <= 1 THEN
      RAISE EXCEPTION 'Cannot demote the last admin';
    END IF;
  END IF;

  SELECT m.role INTO v_current
  FROM public.tenant_memberships m
  WHERE m.tenant_id = v_tenant AND m.user_id = p_user_id AND m.status = 'active' AND m.revoked_at IS NULL;

  IF v_current IS NULL THEN
    RAISE EXCEPTION 'Member not found';
  END IF;

  IF v_current = 'admin' AND p_role <> 'admin' THEN
    SELECT count(*)::int INTO v_admin_count
    FROM public.tenant_memberships m
    WHERE m.tenant_id = v_tenant AND m.role = 'admin' AND m.status = 'active' AND m.revoked_at IS NULL;
    IF v_admin_count <= 1 THEN
      RAISE EXCEPTION 'Cannot demote the last admin';
    END IF;
  END IF;

  UPDATE public.tenant_memberships SET role = p_role
  WHERE tenant_id = v_tenant AND user_id = p_user_id AND status = 'active';
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_add_office_invite(text, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_cancel_office_invite(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_office_invites() TO authenticated;
GRANT EXECUTE ON FUNCTION public.try_accept_office_invite() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_member_role(uuid, public.app_role) TO authenticated;
