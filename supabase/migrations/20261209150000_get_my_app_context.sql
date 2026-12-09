/*
  Single membership row for the SPA (avoids PostgREST maybeSingle errors with multiple rows).
  Prefer driver role when a user has more than one active membership (legacy / test data).
*/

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
      WHEN 'dispatcher' THEN 1
      WHEN 'owner' THEN 2
      ELSE 3
    END,
    m.created_at DESC
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_my_app_context() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_app_context() TO authenticated;