-- Super-admin: list e-CMRs likely needing PDF re-export (#verify byte hash). Run in SQL Editor.

CREATE OR REPLACE FUNCTION public.super_admin_list_legacy_pdf_exports(p_limit integer DEFAULT 100)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_limit integer := least(greatest(coalesce(p_limit, 100), 1), 500);
  v_cutoff constant timestamptz := timestamptz '2025-12-11 00:00:00+00';
BEGIN
  IF NOT public.auth_is_super_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;

  RETURN coalesce((
    SELECT jsonb_agg(to_jsonb(r) ORDER BY r.export_hash_at ASC)
    FROM (
      SELECT
        e.id AS ecmr_id,
        e.reference_number,
        e.official_cmr_number,
        e.export_hash_at,
        e.sealed_at,
        t.name AS tenant_name
      FROM public.ecmrs e
      INNER JOIN public.tenants t ON t.id = e.tenant_id
      WHERE e.export_hash IS NOT NULL
        AND e.export_hash_at IS NOT NULL
        AND e.export_hash_at < v_cutoff
      ORDER BY e.export_hash_at ASC
      LIMIT v_limit
    ) r
  ), '[]'::jsonb);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.super_admin_list_legacy_pdf_exports(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.super_admin_list_legacy_pdf_exports(integer) TO authenticated;