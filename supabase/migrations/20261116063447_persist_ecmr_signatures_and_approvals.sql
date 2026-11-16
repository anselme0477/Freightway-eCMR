/*
# Persist e-CMR signatures and dispatcher approvals

1. Modified Table
- `ecmrs.approved_at` (timestamptz, nullable): records when the dispatcher approved the document.
- Existing `signature_shipper`, `signature_carrier`, and `signature_consignee` text columns now store validated JSON signature payloads containing the role, normalized drawing strokes, and signing timestamp.
- Existing location columns are updated with the driver's signing location when coordinates are available.

2. Server-side write operations
- `save_ecmr_signature`: accepts one of the three signature roles, stores the signature only if that role is still unsigned, updates optional signing coordinates, and moves the e-CMR to Completed once all three roles are present.
- `approve_ecmr`: records approval once and returns the complete updated e-CMR row.
- Both functions return the complete row so the driver and dispatcher screens update immediately and Realtime receives a full payload.

3. Security changes
- Signature and approval columns are not granted for direct browser updates.
- The two functions use a fixed search path and validate their inputs on the database server.
- Because this app has no sign-in screen, the functions are callable by anon and authenticated roles for the shared operational workflow. Each signature role can be written only once, and approval is idempotent.

4. Important notes
- This migration is additive and preserves all existing rows and columns.
- Existing status, timestamp, no-delete, and Realtime configuration remain unchanged.
*/

ALTER TABLE public.ecmrs
  ADD COLUMN IF NOT EXISTS approved_at timestamptz;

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
    AND v_row.signature_consignee IS NOT NULL
    AND v_row.status <> 'Completed' THEN
    UPDATE public.ecmrs
    SET status = 'Completed', updated_at = now()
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
  UPDATE public.ecmrs
  SET approved_at = COALESCE(approved_at, now()), updated_at = now()
  WHERE id = p_ecmr_id
  RETURNING * INTO v_row;

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'e-CMR not found';
  END IF;

  RETURN NEXT v_row;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.save_ecmr_signature(uuid, text, jsonb, double precision, double precision) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.save_ecmr_signature(uuid, text, jsonb, double precision, double precision) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_ecmr_signature(uuid, text, jsonb, double precision, double precision) TO anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.approve_ecmr(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.approve_ecmr(uuid) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.approve_ecmr(uuid) TO anon, authenticated;
