/*
# Whistleblower portal: anonymous reports, message threads and admin functions

1. New Tables
- `reports`: one row per anonymous report. Stores the company, a category, a status (new / in_review / closed) and a SHA-256 hash of a secret tracking token. No IP address, device, or user metadata is stored.
- `report_messages`: the message thread for each report. Messages come from the reporter (anonymous) or the admin (HR manager).

2. Functions (the only way in)
- `onboard_tenant`: completes company onboarding, sets the reporting slug and stores a hash of the admin key. Runs once.
- `set_plan`: sets the simulated subscription tier.
- `submit_report`: public. Creates an anonymous report and its first message, and returns a one-time tracking token.
- `get_report_thread`: public. Returns the report status and thread for a tracking token only.
- `reporter_send_message`: public. Lets the reporter add a message to their own thread using the tracking token.
- `admin_list_reports`, `admin_get_thread`, `admin_reply`, `admin_set_status`: available only with the company admin key.

3. Security
- Row level security enabled on both tables with no policies and no table grants, so the public API cannot read or write them directly.
- All functions are SECURITY DEFINER with a fixed search path. Helper functions are not callable by the public.
- Tokens and admin keys are stored only as SHA-256 hashes.
- Public functions return generic error messages so that report existence cannot be probed.

4. Notes
- No columns are dropped or changed. The tenants table gets no new grants.
- Re-running this migration is safe: functions use CREATE OR REPLACE and tables use IF NOT EXISTS.
*/

CREATE TABLE IF NOT EXISTS reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('fraud', 'harassment', 'discrimination', 'safety', 'environment', 'corruption', 'data_privacy', 'other')),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_review', 'closed')),
  access_token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS report_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  sender text NOT NULL CHECK (sender IN ('reporter', 'admin')),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 5000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS report_messages_report_id_idx ON report_messages (report_id, created_at);
CREATE INDEX IF NOT EXISTS reports_tenant_id_idx ON reports (tenant_id, created_at);

ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_messages ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON reports FROM anon, authenticated;
REVOKE ALL ON report_messages FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.hash_secret(p_value text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT encode(sha256(convert_to(p_value, 'UTF8')), 'hex');
$$;

CREATE OR REPLACE FUNCTION public.assert_admin(p_slug text, p_admin_key text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  SELECT id INTO v_tenant
  FROM tenants
  WHERE slug = p_slug AND admin_key_hash = hash_secret(p_admin_key);

  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'Invalid admin key' USING ERRCODE = '28000';
  END IF;

  RETURN v_tenant;
END;
$$;

CREATE OR REPLACE FUNCTION public.onboard_tenant(p_name text, p_slug text, p_admin_key text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF char_length(btrim(p_name)) < 2 OR char_length(p_name) > 120 THEN
    RAISE EXCEPTION 'Company name must be between 2 and 120 characters';
  END IF;
  IF p_slug !~ '^[a-z0-9-]{8,40}$' THEN
    RAISE EXCEPTION 'Invalid reporting link';
  END IF;
  IF char_length(p_admin_key) < 16 THEN
    RAISE EXCEPTION 'Admin key is too short';
  END IF;

  UPDATE tenants
  SET name = btrim(p_name), slug = p_slug, admin_key_hash = hash_secret(p_admin_key)
  WHERE admin_key_hash IS NULL
    AND id = '00000000-0000-0000-0000-000000000001';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Onboarding has already been completed';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_plan(p_plan text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_plan NOT IN ('starter', 'professional', 'enterprise') THEN
    RAISE EXCEPTION 'Unknown plan';
  END IF;

  UPDATE tenants SET plan = p_plan WHERE id = '00000000-0000-0000-0000-000000000001';
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_report(p_slug text, p_category text, p_body text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_report uuid;
  v_token text;
BEGIN
  SELECT id INTO v_tenant FROM tenants WHERE slug = p_slug;
  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'This reporting channel is not available';
  END IF;

  IF p_category NOT IN ('fraud', 'harassment', 'discrimination', 'safety', 'environment', 'corruption', 'data_privacy', 'other') THEN
    RAISE EXCEPTION 'Please choose a valid category';
  END IF;

  IF char_length(btrim(p_body)) < 20 OR char_length(p_body) > 5000 THEN
    RAISE EXCEPTION 'Your report must be between 20 and 5000 characters';
  END IF;

  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

  INSERT INTO reports (tenant_id, category, access_token_hash)
  VALUES (v_tenant, p_category, hash_secret(v_token))
  RETURNING id INTO v_report;

  INSERT INTO report_messages (report_id, sender, body)
  VALUES (v_report, 'reporter', btrim(p_body));

  RETURN v_token;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_report_thread(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_report reports%ROWTYPE;
BEGIN
  SELECT * INTO v_report FROM reports WHERE access_token_hash = hash_secret(p_token);
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No report matches this tracking code';
  END IF;

  RETURN jsonb_build_object(
    'category', v_report.category,
    'status', v_report.status,
    'created_at', v_report.created_at,
    'messages', (
      SELECT coalesce(jsonb_agg(jsonb_build_object('sender', m.sender, 'body', m.body, 'created_at', m.created_at) ORDER BY m.created_at), '[]'::jsonb)
      FROM report_messages m
      WHERE m.report_id = v_report.id
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.reporter_send_message(p_token text, p_body text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_report uuid;
BEGIN
  SELECT id INTO v_report FROM reports WHERE access_token_hash = hash_secret(p_token);
  IF v_report IS NULL THEN
    RAISE EXCEPTION 'No report matches this tracking code';
  END IF;

  IF char_length(btrim(p_body)) < 1 OR char_length(p_body) > 5000 THEN
    RAISE EXCEPTION 'Message must be between 1 and 5000 characters';
  END IF;

  INSERT INTO report_messages (report_id, sender, body) VALUES (v_report, 'reporter', btrim(p_body));
  UPDATE reports SET updated_at = now() WHERE id = v_report;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_list_reports(p_slug text, p_admin_key text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  v_tenant := assert_admin(p_slug, p_admin_key);

  RETURN (
    SELECT coalesce(jsonb_agg(row_to_json(x) ORDER BY x.created_at DESC), '[]'::jsonb)
    FROM (
      SELECT r.id, r.category, r.status, r.created_at, r.updated_at,
        (SELECT count(*) FROM report_messages m WHERE m.report_id = r.id) AS message_count
      FROM reports r
      WHERE r.tenant_id = v_tenant
    ) x
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_get_thread(p_slug text, p_admin_key text, p_report_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_report reports%ROWTYPE;
BEGIN
  v_tenant := assert_admin(p_slug, p_admin_key);

  SELECT * INTO v_report FROM reports WHERE id = p_report_id AND tenant_id = v_tenant;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Report not found';
  END IF;

  RETURN jsonb_build_object(
    'id', v_report.id,
    'category', v_report.category,
    'status', v_report.status,
    'created_at', v_report.created_at,
    'messages', (
      SELECT coalesce(jsonb_agg(jsonb_build_object('sender', m.sender, 'body', m.body, 'created_at', m.created_at) ORDER BY m.created_at), '[]'::jsonb)
      FROM report_messages m
      WHERE m.report_id = v_report.id
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_reply(p_slug text, p_admin_key text, p_report_id uuid, p_body text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  v_tenant := assert_admin(p_slug, p_admin_key);

  IF NOT EXISTS (SELECT 1 FROM reports WHERE id = p_report_id AND tenant_id = v_tenant) THEN
    RAISE EXCEPTION 'Report not found';
  END IF;

  IF char_length(btrim(p_body)) < 1 OR char_length(p_body) > 5000 THEN
    RAISE EXCEPTION 'Message must be between 1 and 5000 characters';
  END IF;

  INSERT INTO report_messages (report_id, sender, body) VALUES (p_report_id, 'admin', btrim(p_body));
  UPDATE reports SET updated_at = now(), status = CASE WHEN status = 'new' THEN 'in_review' ELSE status END
  WHERE id = p_report_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_status(p_slug text, p_admin_key text, p_report_id uuid, p_status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  v_tenant := assert_admin(p_slug, p_admin_key);

  IF p_status NOT IN ('new', 'in_review', 'closed') THEN
    RAISE EXCEPTION 'Unknown status';
  END IF;

  UPDATE reports SET status = p_status, updated_at = now()
  WHERE id = p_report_id AND tenant_id = v_tenant;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Report not found';
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.hash_secret(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.assert_admin(text, text) FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.onboard_tenant(text, text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.set_plan(text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.submit_report(text, text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_report_thread(text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.reporter_send_message(text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.admin_list_reports(text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.admin_get_thread(text, text, uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.admin_reply(text, text, uuid, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.admin_set_status(text, text, uuid, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.onboard_tenant(text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_plan(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_report(text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_report_thread(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reporter_send_message(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_reports(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_thread(text, text, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_reply(text, text, uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_status(text, text, uuid, text) TO anon, authenticated;
