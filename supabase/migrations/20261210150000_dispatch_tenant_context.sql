/*
  Resolve dispatch tenant reliably (owner/dispatcher membership, not random LIMIT 1 row).
  Fixes Team load "Not authorized" when multiple memberships exist and aligns driver list with assign.
*/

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
    AND m.role IN ('owner', 'dispatcher')
  ORDER BY
    CASE m.role WHEN 'owner' THEN 0 WHEN 'dispatcher' THEN 1 ELSE 2 END,
    m.created_at DESC
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_my_dispatch_tenant_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_dispatch_tenant_id() TO authenticated;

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
  v_tenant := public.get_my_dispatch_tenant_id();
  IF v_tenant IS NULL THEN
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
  v_tenant := public.get_my_dispatch_tenant_id();
  IF v_tenant IS NULL THEN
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