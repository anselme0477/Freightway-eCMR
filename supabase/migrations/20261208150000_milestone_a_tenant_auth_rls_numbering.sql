/*
# Milestone A — tenant isolation, auth memberships, sequential CMR numbers, immutability

1. Roles & memberships (maps to owner / dispatcher / driver)
2. tenant_id on e-CMR–related tables (backfilled to demo tenant)
3. Gap-free per-tenant yearly numbering on activate_ecmr()
4. immutable_at when all three signatures are present
5. RLS scoped to authenticated users with tenant membership (anon removed from ecmrs)
*/

DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('owner', 'dispatcher', 'driver');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.tenant_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, user_id)
);

CREATE INDEX IF NOT EXISTS tenant_memberships_user_id_idx ON public.tenant_memberships (user_id);

ALTER TABLE public.ecmrs
  ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES public.tenants(id),
  ADD COLUMN IF NOT EXISTS official_cmr_number text,
  ADD COLUMN IF NOT EXISTS activated_at timestamptz,
  ADD COLUMN IF NOT EXISTS immutable_at timestamptz;

UPDATE public.ecmrs
SET tenant_id = '00000000-0000-0000-0000-000000000001'
WHERE tenant_id IS NULL;

ALTER TABLE public.ecmrs
  ALTER COLUMN tenant_id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS ecmrs_tenant_official_number_uidx
  ON public.ecmrs (tenant_id, official_cmr_number)
  WHERE official_cmr_number IS NOT NULL;

CREATE INDEX IF NOT EXISTS ecmrs_tenant_id_idx ON public.ecmrs (tenant_id);

ALTER TABLE public.ecmr_audit_logs
  ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES public.tenants(id);

UPDATE public.ecmr_audit_logs
SET tenant_id = '00000000-0000-0000-0000-000000000001'
WHERE tenant_id IS NULL;

ALTER TABLE public.ecmr_audit_logs
  ALTER COLUMN tenant_id SET NOT NULL;

ALTER TABLE public.ecmr_email_contacts
  ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES public.tenants(id);

UPDATE public.ecmr_email_contacts
SET tenant_id = '00000000-0000-0000-0000-000000000001'
WHERE tenant_id IS NULL;

ALTER TABLE public.ecmr_email_contacts
  ALTER COLUMN tenant_id SET NOT NULL;

ALTER TABLE public.ecmr_email_log
  ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES public.tenants(id);

UPDATE public.ecmr_email_log
SET tenant_id = '00000000-0000-0000-0000-000000000001'
WHERE tenant_id IS NULL;

ALTER TABLE public.ecmr_email_log
  ALTER COLUMN tenant_id SET NOT NULL;

CREATE TABLE IF NOT EXISTS public.cmr_number_sequences (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  year int NOT NULL CHECK (year >= 2000 AND year <= 2100),
  last_number int NOT NULL DEFAULT 0 CHECK (last_number >= 0),
  PRIMARY KEY (tenant_id, year)
);

CREATE OR REPLACE FUNCTION public.auth_user_has_tenant_role(p_tenant_id uuid, p_roles public.app_role[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tenant_memberships m
    WHERE m.user_id = auth.uid()
      AND m.tenant_id = p_tenant_id
      AND m.role = ANY (p_roles)
  );
$$;

CREATE OR REPLACE FUNCTION public.auth_user_tenant_ids()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT tenant_id FROM public.tenant_memberships WHERE user_id = auth.uid();
$$;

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

  IF NOT public.auth_user_has_tenant_role(p_tenant_id, ARRAY['owner', 'dispatcher']::public.app_role[]) THEN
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
  v_tenant_id uuid;
  v_name text := trim(p_company_name);
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF v_name IS NULL OR length(v_name) < 2 THEN
    RAISE EXCEPTION 'Company name is required';
  END IF;

  IF EXISTS (SELECT 1 FROM public.tenant_memberships WHERE user_id = auth.uid()) THEN
    RAISE EXCEPTION 'User already belongs to a company';
  END IF;

  INSERT INTO public.tenants (name, plan)
  VALUES (v_name, 'starter')
  RETURNING id INTO v_tenant_id;

  INSERT INTO public.tenant_memberships (tenant_id, user_id, role)
  VALUES (v_tenant_id, auth.uid(), 'owner');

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

  IF NOT public.auth_user_has_tenant_role(v_row.tenant_id, ARRAY['owner', 'dispatcher']::public.app_role[]) THEN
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

CREATE OR REPLACE FUNCTION public.prevent_ecmr_immutable_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.immutable_at IS NOT NULL THEN
    RAISE EXCEPTION 'e-CMR is immutable';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS ecmrs_immutable_guard ON public.ecmrs;
CREATE TRIGGER ecmrs_immutable_guard
  BEFORE UPDATE ON public.ecmrs
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_ecmr_immutable_update();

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
    ARRAY['owner', 'dispatcher', 'driver']::public.app_role[]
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
    ARRAY['owner', 'dispatcher']::public.app_role[]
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
  WHERE user_id = auth.uid() AND role = 'owner'
  LIMIT 1;

  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'Only an owner can change the plan';
  END IF;

  UPDATE public.tenants SET plan = p_plan WHERE id = v_tenant;
END;
$$;

-- RLS: tenant memberships
ALTER TABLE public.tenant_memberships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "memberships_select_own" ON public.tenant_memberships;
CREATE POLICY "memberships_select_own" ON public.tenant_memberships
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- RLS: ecmrs (authenticated + tenant scope only)
DROP POLICY IF EXISTS "shared_select_ecmrs" ON public.ecmrs;
DROP POLICY IF EXISTS "shared_insert_ecmrs" ON public.ecmrs;
DROP POLICY IF EXISTS "shared_update_ecmrs" ON public.ecmrs;
DROP POLICY IF EXISTS "shared_delete_ecmrs" ON public.ecmrs;

DROP POLICY IF EXISTS "tenant_select_ecmrs" ON public.ecmrs;
CREATE POLICY "tenant_select_ecmrs" ON public.ecmrs
  FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT public.auth_user_tenant_ids()));

DROP POLICY IF EXISTS "tenant_insert_ecmrs" ON public.ecmrs;
CREATE POLICY "tenant_insert_ecmrs" ON public.ecmrs
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id IN (SELECT public.auth_user_tenant_ids())
    AND public.auth_user_has_tenant_role(
      tenant_id,
      ARRAY['owner', 'dispatcher', 'driver']::public.app_role[]
    )
  );

DROP POLICY IF EXISTS "tenant_update_ecmrs" ON public.ecmrs;
CREATE POLICY "tenant_update_ecmrs" ON public.ecmrs
  FOR UPDATE TO authenticated
  USING (
    tenant_id IN (SELECT public.auth_user_tenant_ids())
    AND immutable_at IS NULL
  )
  WITH CHECK (tenant_id IN (SELECT public.auth_user_tenant_ids()));

REVOKE ALL ON public.ecmrs FROM anon;
REVOKE DELETE ON public.ecmrs FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.ecmrs TO authenticated;

-- Restrict INSERT columns: include tenant_id
REVOKE INSERT ON public.ecmrs FROM authenticated;
GRANT INSERT (
  tenant_id,
  reference_number,
  truck_license_plate,
  trailer_license_plate,
  driver_name,
  status,
  cargo_details,
  document_url,
  location_lat,
  location_lng
) ON public.ecmrs TO authenticated;

REVOKE UPDATE ON public.ecmrs FROM authenticated;
GRANT UPDATE (status, updated_at) ON public.ecmrs TO authenticated;

-- Audit logs
DROP POLICY IF EXISTS "ecmr_audit_logs_select" ON public.ecmr_audit_logs;
DROP POLICY IF EXISTS "ecmr_audit_logs_insert" ON public.ecmr_audit_logs;

DROP POLICY IF EXISTS "tenant_select_ecmr_audit_logs" ON public.ecmr_audit_logs;
CREATE POLICY "tenant_select_ecmr_audit_logs" ON public.ecmr_audit_logs
  FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT public.auth_user_tenant_ids()));

DROP POLICY IF EXISTS "tenant_insert_ecmr_audit_logs" ON public.ecmr_audit_logs;
CREATE POLICY "tenant_insert_ecmr_audit_logs" ON public.ecmr_audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id IN (SELECT public.auth_user_tenant_ids()));

REVOKE ALL ON public.ecmr_audit_logs FROM anon;
GRANT SELECT, INSERT ON public.ecmr_audit_logs TO authenticated;

-- Email contacts & log (tenant scoped)
DROP POLICY IF EXISTS "ecmr_email_contacts_select" ON public.ecmr_email_contacts;
DROP POLICY IF EXISTS "ecmr_email_contacts_insert" ON public.ecmr_email_contacts;
DROP POLICY IF EXISTS "ecmr_email_contacts_delete" ON public.ecmr_email_contacts;

DROP POLICY IF EXISTS "tenant_ecmr_email_contacts_select" ON public.ecmr_email_contacts;
CREATE POLICY "tenant_ecmr_email_contacts_select" ON public.ecmr_email_contacts
  FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT public.auth_user_tenant_ids()));

DROP POLICY IF EXISTS "tenant_ecmr_email_contacts_insert" ON public.ecmr_email_contacts;
CREATE POLICY "tenant_ecmr_email_contacts_insert" ON public.ecmr_email_contacts
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id IN (SELECT public.auth_user_tenant_ids()));

DROP POLICY IF EXISTS "tenant_ecmr_email_contacts_delete" ON public.ecmr_email_contacts;
CREATE POLICY "tenant_ecmr_email_contacts_delete" ON public.ecmr_email_contacts
  FOR DELETE TO authenticated
  USING (tenant_id IN (SELECT public.auth_user_tenant_ids()));

REVOKE ALL ON public.ecmr_email_contacts FROM anon;
GRANT SELECT, INSERT, DELETE ON public.ecmr_email_contacts TO authenticated;

DROP POLICY IF EXISTS "ecmr_email_log_select" ON public.ecmr_email_log;
DROP POLICY IF EXISTS "ecmr_email_log_insert" ON public.ecmr_email_log;

DROP POLICY IF EXISTS "tenant_ecmr_email_log_select" ON public.ecmr_email_log;
CREATE POLICY "tenant_ecmr_email_log_select" ON public.ecmr_email_log
  FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT public.auth_user_tenant_ids()));

DROP POLICY IF EXISTS "tenant_ecmr_email_log_insert" ON public.ecmr_email_log;
CREATE POLICY "tenant_ecmr_email_log_insert" ON public.ecmr_email_log
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id IN (SELECT public.auth_user_tenant_ids()));

REVOKE ALL ON public.ecmr_email_log FROM anon;
GRANT SELECT, INSERT ON public.ecmr_email_log TO authenticated;

-- Function grants
REVOKE EXECUTE ON FUNCTION public.register_tenant_for_user(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_tenant_for_user(text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.activate_ecmr(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.activate_ecmr(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.next_official_cmr_number(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.next_official_cmr_number(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.save_ecmr_signature(uuid, text, jsonb, double precision, double precision) FROM anon;
REVOKE EXECUTE ON FUNCTION public.approve_ecmr(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.save_ecmr_signature(uuid, text, jsonb, double precision, double precision) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_ecmr(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.set_plan(text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_plan(text) TO authenticated;