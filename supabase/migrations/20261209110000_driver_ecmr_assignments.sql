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