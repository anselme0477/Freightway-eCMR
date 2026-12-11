/*
# Milestone I Phase 2 — seal timestamps, roadside 48h window, public track modes
*/

ALTER TABLE public.ecmrs
  ADD COLUMN IF NOT EXISTS sealed_at timestamptz,
  ADD COLUMN IF NOT EXISTS roadside_visible_until timestamptz,
  ADD COLUMN IF NOT EXISTS seal_export_hash text,
  ADD COLUMN IF NOT EXISTS verification_code_hash text;

CREATE INDEX IF NOT EXISTS ecmrs_roadside_visible_until_idx
  ON public.ecmrs (roadside_visible_until)
  WHERE roadside_visible_until IS NOT NULL;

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

  IF p_event NOT IN ('submission', 'arrived_loading', 'arrived_unloading', 'signature', 'sealed') THEN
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
    'user_agent', coalesce(p_user_agent, ''),
    'device_id', coalesce(p_device_id, '')
  );

  v_payload_hash := encode(digest(v_payload::text, 'sha256'), 'hex');

  SELECT chain_hash INTO v_prev_chain
  FROM public.ecmr_audit_logs
  WHERE ecmr_id = p_ecmr_id
  ORDER BY captured_at DESC, created_at DESC
  LIMIT 1;

  v_chain_hash := encode(
    digest(
      coalesce(v_prev_chain, '') || v_payload_hash,
      'sha256'
    ),
    'hex'
  );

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
    client_ip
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
    v_ip
  )
  RETURNING id INTO v_id;

  RETURN v_id;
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
SET search_path = public
AS $$
DECLARE
  v_row public.ecmrs;
  v_hash text;
  v_first_seal boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_row FROM public.ecmrs WHERE id = p_ecmr_id;
  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'e-CMR not found';
  END IF;

  IF NOT public.auth_user_has_tenant_role(v_row.tenant_id, ARRAY['owner', 'dispatcher']::public.app_role[]) THEN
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
    'seal_export_hash', v_row.seal_export_hash
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.seal_ecmr_for_roadside(uuid, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.seal_ecmr_for_roadside(uuid, text, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.public_track_ecmr(p_lookup text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.ecmrs;
  v_lookup text := upper(trim(p_lookup));
  v_hash_prefix text;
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

  v_hash_prefix := left(coalesce(v_row.seal_export_hash, v_row.export_hash, ''), 16);

  IF v_row.sealed_at IS NOT NULL
     AND v_row.roadside_visible_until IS NOT NULL
     AND now() > v_row.roadside_visible_until THEN
    RETURN jsonb_build_object(
      'found', true,
      'mode', 'sealed_expired',
      'reference_number', v_row.reference_number,
      'official_cmr_number', v_row.official_cmr_number,
      'sealed_at', v_row.sealed_at,
      'export_hash_prefix', v_hash_prefix
    );
  END IF;

  RETURN jsonb_build_object(
    'found', true,
    'mode', 'live',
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
    'export_hash_prefix', v_hash_prefix,
    'sealed_at', v_row.sealed_at,
    'roadside_visible_until', v_row.roadside_visible_until
  );
END;
$$;