/*
  Driver allowlist: dispatch adds invited drivers (name + work email).
  Driver sign-up + join code only succeeds when auth email matches a pending invite.
*/

CREATE TABLE IF NOT EXISTS public.tenant_driver_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  email text NOT NULL,
  display_name text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'canceled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  canceled_at timestamptz,
  canceled_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  accepted_at timestamptz,
  accepted_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS tenant_driver_invites_pending_email_idx
  ON public.tenant_driver_invites (tenant_id, lower(email))
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS tenant_driver_invites_tenant_status_idx
  ON public.tenant_driver_invites (tenant_id, status);

ALTER TABLE public.tenant_driver_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tenant_driver_invites FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.normalize_invite_email(p_email text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT lower(trim(p_email));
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
    v_tenant, ARRAY['owner', 'dispatcher']::public.app_role[]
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
    v_tenant, ARRAY['owner', 'dispatcher']::public.app_role[]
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
    v_tenant, ARRAY['owner', 'dispatcher']::public.app_role[]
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
    v_tenant, ARRAY['owner', 'dispatcher']::public.app_role[]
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

CREATE OR REPLACE FUNCTION public.accept_join_code(p_code text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_hash text;
  v_row public.tenant_join_codes%ROWTYPE;
  v_membership_id uuid;
  v_auth_email text;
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

  SELECT lower(u.email::text) INTO v_auth_email FROM auth.users u WHERE u.id = auth.uid();
  IF v_auth_email IS NULL OR length(v_auth_email) < 3 THEN
    RAISE EXCEPTION 'Your account must have an email matching the invite from dispatch';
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

  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_driver_invites i
    WHERE i.tenant_id = v_row.tenant_id
      AND lower(i.email) = v_auth_email
      AND i.status = 'pending'
  ) THEN
    RAISE EXCEPTION 'Your work email is not on the driver invite list. Ask dispatch to add you in Settings, Team.';
  END IF;

  PERFORM public.ensure_profile();

  INSERT INTO public.tenant_memberships (tenant_id, user_id, role, status)
  VALUES (v_row.tenant_id, auth.uid(), 'driver', 'active')
  RETURNING id INTO v_membership_id;

  UPDATE public.tenant_driver_invites
  SET status = 'accepted', accepted_at = now(), accepted_user_id = auth.uid()
  WHERE tenant_id = v_row.tenant_id
    AND lower(email) = v_auth_email
    AND status = 'pending';

  INSERT INTO public.driver_credentials (user_id, must_set_pin)
  VALUES (auth.uid(), true)
  ON CONFLICT (user_id) DO UPDATE SET must_set_pin = true;

  RETURN v_row.tenant_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_add_driver_invite(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_import_driver_invites(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_cancel_driver_invite(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_driver_invites() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.admin_add_driver_invite(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_import_driver_invites(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_cancel_driver_invite(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_driver_invites() TO authenticated;