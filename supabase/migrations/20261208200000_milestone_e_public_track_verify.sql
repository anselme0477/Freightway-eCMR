/*
# Milestone E — public track & verify (anon-safe RPCs, no direct table reads)
*/

CREATE OR REPLACE FUNCTION public.public_track_ecmr(p_lookup text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.ecmrs;
  v_lookup text := upper(trim(p_lookup));
BEGIN
  IF length(v_lookup) < 2 THEN
    RETURN jsonb_build_object('found', false, 'error', 'invalid_lookup');
  END IF;

  SELECT * INTO v_row
  FROM public.ecmrs
  WHERE upper(trim(reference_number)) = v_lookup
     OR (official_cmr_number IS NOT NULL AND upper(trim(official_cmr_number)) = v_lookup)
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_row.id IS NULL THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  RETURN jsonb_build_object(
    'found', true,
    'reference_number', v_row.reference_number,
    'official_cmr_number', v_row.official_cmr_number,
    'status', v_row.status::text,
    'created_at', v_row.created_at,
    'updated_at', v_row.updated_at,
    'activated_at', v_row.activated_at,
    'immutable_at', v_row.immutable_at,
    'truck_license_plate', v_row.truck_license_plate,
    'place_of_delivery', coalesce(v_row.legal_data->>'box3PlaceOfDelivery', ''),
    'has_shipper_signature', v_row.signature_shipper IS NOT NULL,
    'has_carrier_signature', v_row.signature_carrier IS NOT NULL,
    'has_consignee_signature', v_row.signature_consignee IS NOT NULL,
    'export_hash_prefix', left(coalesce(v_row.export_hash, ''), 16)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.public_verify_ecmr(p_lookup text, p_export_hash text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.ecmrs;
  v_lookup text := upper(trim(p_lookup));
  v_hash text := lower(trim(coalesce(p_export_hash, '')));
BEGIN
  IF length(v_lookup) < 2 OR length(v_hash) < 64 THEN
    RETURN jsonb_build_object('found', false, 'valid', false, 'error', 'invalid_input');
  END IF;

  SELECT * INTO v_row
  FROM public.ecmrs
  WHERE upper(trim(reference_number)) = v_lookup
     OR (official_cmr_number IS NOT NULL AND upper(trim(official_cmr_number)) = v_lookup)
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_row.id IS NULL THEN
    RETURN jsonb_build_object('found', false, 'valid', false);
  END IF;

  RETURN jsonb_build_object(
    'found', true,
    'valid', v_row.export_hash IS NOT NULL AND lower(v_row.export_hash) = v_hash,
    'reference_number', v_row.reference_number,
    'official_cmr_number', v_row.official_cmr_number,
    'export_hash_at', v_row.export_hash_at,
    'has_export_hash', v_row.export_hash IS NOT NULL
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.public_track_ecmr(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_track_ecmr(text) TO anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.public_verify_ecmr(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_verify_ecmr(text, text) TO anon, authenticated;