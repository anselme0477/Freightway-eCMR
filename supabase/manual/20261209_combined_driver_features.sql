/*
  FreightWay — run ONCE in Supabase SQL Editor (production).
  Prerequisites: Milestone A (tenant_memberships, auth_user_has_tenant_role) and ensure_profile()
  from migration 20261209000000_platform_plans_super_admin.sql if accept_join_code is used.

  Part 1: driver CMR assignments (max 5)
  Part 2: join codes, PIN, soft revoke team
*/

/*
# Driver e-CMR assignments (max 5 active per driver)

Dispatchers assign CMRs to driver users. Drivers see only active assignments until they
confirm end of duty. Dispatchers and owners still see the full ecmrs table.
*/

CREATE TABLE IF NOT EXISTS public.ecmr_driver_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  ecmr_id uuid NOT NULL REFERENCES public.ecmrs(id) ON DELETE CASCADE,
  driver_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  duty_completed_at timestamptz,
  CONSTRAINT ecmr_driver_assignments_ecmr_id_key UNIQUE (ecmr_id)
);

CREATE INDEX IF NOT EXISTS ecmr_driver_assignments_driver_active_idx
  ON public.ecmr_driver_assignments (driver_user_id, tenant_id)
  WHERE duty_completed_at IS NULL;

ALTER TABLE public.ecmr_driver_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_select_ecmr_driver_assignments" ON public.ecmr_driver_assignments;
CREATE POLICY "tenant_select_ecmr_driver_assignments" ON public.ecmr_driver_assignments
  FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT public.auth_user_tenant_ids()));

REVOKE ALL ON public.ecmr_driver_assignments FROM anon;
GRANT SELECT ON public.ecmr_driver_assignments TO authenticated;

-- Realtime: driver inbox updates when dispatcher assigns
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.ecmr_driver_assignments;
  END IF;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.count_active_driver_assignments(p_driver_user_id uuid, p_exclude_ecmr_id uuid DEFAULT NULL)
RETURNS int
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::int
  FROM public.ecmr_driver_assignments a
  WHERE a.driver_user_id = p_driver_user_id
    AND a.duty_completed_at IS NULL
    AND (p_exclude_ecmr_id IS NULL OR a.ecmr_id <> p_exclude_ecmr_id);
$$;

CREATE OR REPLACE FUNCTION public.list_tenant_drivers()
RETURNS TABLE (user_id uuid, email text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  SELECT tenant_id INTO v_tenant
  FROM public.tenant_memberships
  WHERE user_id = auth.uid()
  LIMIT 1;

  IF v_tenant IS NULL THEN
    RETURN;
  END IF;

  IF NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['owner', 'dispatcher']::public.app_role[]) THEN
    RAISE EXCEPTION 'Only dispatchers can list drivers';
  END IF;

  RETURN QUERY
  SELECT m.user_id, u.email::text
  FROM public.tenant_memberships m
  JOIN auth.users u ON u.id = m.user_id
  WHERE m.tenant_id = v_tenant
    AND m.role = 'driver'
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
    ARRAY['owner', 'dispatcher']::public.app_role[]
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

  IF NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['owner', 'dispatcher']::public.app_role[]) THEN
    RAISE EXCEPTION 'Only dispatchers can assign drivers';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_memberships m
    WHERE m.tenant_id = v_tenant AND m.user_id = p_driver_user_id AND m.role = 'driver'
  ) THEN
    RAISE EXCEPTION 'User is not a driver in this company';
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

CREATE OR REPLACE FUNCTION public.complete_driver_duty(p_ecmr_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated int;
BEGIN
  WITH updated AS (
    UPDATE public.ecmr_driver_assignments a
    SET duty_completed_at = now()
    FROM public.ecmrs e
    WHERE a.ecmr_id = p_ecmr_id
      AND e.id = p_ecmr_id
      AND a.driver_user_id = auth.uid()
      AND a.duty_completed_at IS NULL
      AND public.auth_user_has_tenant_role(e.tenant_id, ARRAY['driver']::public.app_role[])
    RETURNING a.id
  )
  SELECT count(*)::int INTO v_updated FROM updated;

  IF v_updated = 0 THEN
    RAISE EXCEPTION 'Assignment not found or duty already completed';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_my_driver_ecmrs()
RETURNS SETOF public.ecmrs
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT e.*
  FROM public.ecmr_driver_assignments a
  JOIN public.ecmrs e ON e.id = a.ecmr_id
  WHERE a.driver_user_id = auth.uid()
    AND a.duty_completed_at IS NULL
    AND e.tenant_id IN (SELECT public.auth_user_tenant_ids())
  ORDER BY a.assigned_at ASC
  LIMIT 5;
$$;

REVOKE ALL ON FUNCTION public.list_tenant_drivers() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_ecmr_driver_assignment(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.assign_ecmr_to_driver(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.complete_driver_duty(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_my_driver_ecmrs() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.list_tenant_drivers() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_ecmr_driver_assignment(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_ecmr_to_driver(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_driver_duty(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_my_driver_ecmrs() TO authenticated;

-- ========== PART 2 ==========

/*
# Driver team: soft revoke, join codes, PIN lock

- Memberships: active vs revoked (history kept for compliance)
- Join codes: drivers join tenant without creating a company
- driver_credentials: bcrypt PIN verified server-side
*/

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- Membership lifecycle
-- ---------------------------------------------------------------------------

ALTER TABLE public.tenant_memberships
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'revoked'));

ALTER TABLE public.tenant_memberships
  ADD COLUMN IF NOT EXISTS revoked_at timestamptz,
  ADD COLUMN IF NOT EXISTS revoked_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

UPDATE public.tenant_memberships SET status = 'active' WHERE status IS NULL;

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
      AND m.status = 'active'
      AND m.revoked_at IS NULL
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
  SELECT tenant_id
  FROM public.tenant_memberships
  WHERE user_id = auth.uid()
    AND status = 'active'
    AND revoked_at IS NULL;
$$;

CREATE OR REPLACE FUNCTION public.user_has_active_membership()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.tenant_memberships m
    WHERE m.user_id = auth.uid()
      AND m.status = 'active'
      AND m.revoked_at IS NULL
  );
$$;

-- ---------------------------------------------------------------------------
-- Join codes (store hash only)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.tenant_join_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  role public.app_role NOT NULL DEFAULT 'driver',
  code_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  revoked_at timestamptz,
  expires_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS tenant_join_codes_one_active_per_role
  ON public.tenant_join_codes (tenant_id, role)
  WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS tenant_join_codes_hash_active_idx
  ON public.tenant_join_codes (code_hash)
  WHERE revoked_at IS NULL;

ALTER TABLE public.tenant_join_codes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tenant_join_codes FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.hash_join_code(p_code text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT encode(
    digest(upper(trim(p_code)) || ':freightway-join-v1', 'sha256'),
    'hex'
  );
$$;

CREATE OR REPLACE FUNCTION public.generate_join_code_plain()
RETURNS text
LANGUAGE sql
AS $$
  SELECT upper(
    substr(encode(gen_random_bytes(6), 'hex'), 1, 8)
  );
$$;

CREATE OR REPLACE FUNCTION public.rotate_driver_join_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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
  LIMIT 1;

  IF v_tenant IS NULL OR NOT public.auth_user_has_tenant_role(
    v_tenant, ARRAY['owner', 'dispatcher']::public.app_role[]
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

CREATE OR REPLACE FUNCTION public.accept_join_code(p_code text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hash text;
  v_row public.tenant_join_codes%ROWTYPE;
  v_membership_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF public.user_has_active_membership() THEN
    RAISE EXCEPTION 'You already belong to a company';
  END IF;

  IF p_code IS NULL OR length(trim(p_code)) < 4 THEN
    RAISE EXCEPTION 'Invalid join code';
  END IF;

  v_hash := public.hash_join_code(p_code);

  SELECT * INTO v_row
  FROM public.tenant_join_codes
  WHERE code_hash = v_hash
    AND revoked_at IS NULL
    AND role = 'driver'
    AND (expires_at IS NULL OR expires_at > now())
  LIMIT 1;

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'Join code not found or expired';
  END IF;

  PERFORM public.ensure_profile();

  INSERT INTO public.tenant_memberships (tenant_id, user_id, role, status)
  VALUES (v_row.tenant_id, auth.uid(), 'driver', 'active')
  RETURNING id INTO v_membership_id;

  INSERT INTO public.driver_credentials (user_id, must_set_pin)
  VALUES (auth.uid(), true)
  ON CONFLICT (user_id) DO UPDATE SET must_set_pin = true;

  RETURN v_row.tenant_id;
END;
$$;

-- ---------------------------------------------------------------------------
-- Driver PIN (server-side bcrypt)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.driver_credentials (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
  pin_hash text,
  pin_failed_attempts int NOT NULL DEFAULT 0,
  pin_locked_until timestamptz,
  pin_updated_at timestamptz,
  must_set_pin boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.driver_credentials ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.driver_credentials FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.driver_pin_is_valid_format(p_pin text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT p_pin ~ '^\d{4,6}$';
$$;

CREATE OR REPLACE FUNCTION public.set_driver_pin(p_pin text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.driver_pin_is_valid_format(p_pin) THEN
    RAISE EXCEPTION 'PIN must be 4 to 6 digits';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_memberships m
    WHERE m.user_id = auth.uid()
      AND m.role = 'driver'
      AND m.status = 'active'
      AND m.revoked_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Only active drivers can set a PIN';
  END IF;

  INSERT INTO public.driver_credentials (user_id, pin_hash, pin_failed_attempts, pin_locked_until, must_set_pin, pin_updated_at)
  VALUES (auth.uid(), crypt(p_pin, gen_salt('bf')), 0, NULL, false, now())
  ON CONFLICT (user_id) DO UPDATE
  SET pin_hash = crypt(p_pin, gen_salt('bf')),
      pin_failed_attempts = 0,
      pin_locked_until = NULL,
      must_set_pin = false,
      pin_updated_at = now(),
      updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_driver_pin(p_pin text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_creds public.driver_credentials%ROWTYPE;
  v_ok boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_creds FROM public.driver_credentials WHERE user_id = auth.uid();

  IF v_creds.user_id IS NULL OR v_creds.pin_hash IS NULL THEN
    RAISE EXCEPTION 'PIN not configured';
  END IF;

  IF v_creds.pin_locked_until IS NOT NULL AND v_creds.pin_locked_until > now() THEN
    RAISE EXCEPTION 'PIN locked. Try again later.';
  END IF;

  v_ok := v_creds.pin_hash = crypt(p_pin, v_creds.pin_hash);

  IF v_ok THEN
    UPDATE public.driver_credentials
    SET pin_failed_attempts = 0, pin_locked_until = NULL, updated_at = now()
    WHERE user_id = auth.uid();
    RETURN true;
  END IF;

  UPDATE public.driver_credentials
  SET pin_failed_attempts = pin_failed_attempts + 1,
      pin_locked_until = CASE
        WHEN pin_failed_attempts + 1 >= 5 THEN now() + interval '15 minutes'
        ELSE pin_locked_until
      END,
      updated_at = now()
  WHERE user_id = auth.uid();

  RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.driver_pin_status()
RETURNS TABLE (must_set_pin boolean, is_locked boolean)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_creds public.driver_credentials%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    must_set_pin := true;
    is_locked := false;
    RETURN NEXT;
    RETURN;
  END IF;

  SELECT * INTO v_creds FROM public.driver_credentials WHERE user_id = auth.uid();
  IF v_creds.user_id IS NULL THEN
    must_set_pin := true;
    is_locked := false;
    RETURN NEXT;
    RETURN;
  END IF;

  must_set_pin := coalesce(v_creds.must_set_pin, v_creds.pin_hash IS NULL);
  is_locked := v_creds.pin_locked_until IS NOT NULL AND v_creds.pin_locked_until > now();
  RETURN NEXT;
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
    v_tenant, ARRAY['owner', 'dispatcher']::public.app_role[]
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

-- ---------------------------------------------------------------------------
-- Team directory + revoke (data retained)
-- ---------------------------------------------------------------------------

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
    v_tenant, ARRAY['owner', 'dispatcher']::public.app_role[]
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
  v_owner_count int;
BEGIN
  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Use another admin to remove your access';
  END IF;

  SELECT tenant_id INTO v_tenant
  FROM public.tenant_memberships
  WHERE user_id = auth.uid() AND status = 'active' AND revoked_at IS NULL
  LIMIT 1;

  IF v_tenant IS NULL OR NOT public.auth_user_has_tenant_role(
    v_tenant, ARRAY['owner', 'dispatcher']::public.app_role[]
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

  IF v_target_role = 'owner' THEN
    SELECT count(*)::int INTO v_owner_count
    FROM public.tenant_memberships m
    WHERE m.tenant_id = v_tenant
      AND m.role = 'owner'
      AND m.status = 'active'
      AND m.revoked_at IS NULL;
    IF v_owner_count <= 1 THEN
      RAISE EXCEPTION 'Cannot remove the last owner';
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

-- Only active drivers in assign dropdown
CREATE OR REPLACE FUNCTION public.list_tenant_drivers()
RETURNS TABLE (user_id uuid, email text)
LANGUAGE plpgsql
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

  IF v_tenant IS NULL THEN
    RETURN;
  END IF;

  IF NOT public.auth_user_has_tenant_role(v_tenant, ARRAY['owner', 'dispatcher']::public.app_role[]) THEN
    RAISE EXCEPTION 'Only dispatchers can list drivers';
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
  RETURN v_tenant_id;
END;
$$;

-- Harden assignment FK (keep rows if auth user ever removed)
ALTER TABLE public.ecmr_driver_assignments
  DROP CONSTRAINT IF EXISTS ecmr_driver_assignments_driver_user_id_fkey;

ALTER TABLE public.ecmr_driver_assignments
  ADD CONSTRAINT ecmr_driver_assignments_driver_user_id_fkey
  FOREIGN KEY (driver_user_id) REFERENCES auth.users(id) ON DELETE RESTRICT;

REVOKE ALL ON FUNCTION public.hash_join_code(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.generate_join_code_plain() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.user_has_active_membership() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rotate_driver_join_code() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.accept_join_code(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_driver_pin(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.verify_driver_pin(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.driver_pin_status() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_reset_driver_pin(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_tenant_members() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.revoke_tenant_member(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.user_has_active_membership() TO authenticated;
GRANT EXECUTE ON FUNCTION public.rotate_driver_join_code() TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_join_code(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_driver_pin(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_driver_pin(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.driver_pin_status() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_reset_driver_pin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_tenant_members() TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_tenant_member(uuid) TO authenticated;
