/*
# Restrict e-CMR mutation permissions and maintain update timestamps

1. Modified Table
- `ecmrs`: keeps the existing e-CMR columns and rows unchanged.
- Updates automatically refresh `updated_at`, so live dashboard sorting remains accurate even when another client changes a row.

2. Security changes
- Anonymous and authenticated clients retain SELECT access for the shared dispatcher queue.
- Anonymous and authenticated clients retain INSERT access only for the fields used when a driver submits a new e-CMR.
- Anonymous and authenticated clients may update only `status` and `updated_at`, which are the operational fields used by the dispatcher dashboard.
- DELETE is explicitly revoked so submitted e-CMR records cannot be removed through the Data API.
- The timestamp trigger function has a fixed search path and is not callable by public API roles.

3. Important notes
- This migration is additive and preserves all existing rows and columns.
- The existing RLS policies remain in place; grants and policies work together to protect the shared no-login operational queue.
*/

CREATE OR REPLACE FUNCTION public.set_ecmrs_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_ecmrs_updated_at ON public.ecmrs;
CREATE TRIGGER set_ecmrs_updated_at
BEFORE UPDATE ON public.ecmrs
FOR EACH ROW
EXECUTE FUNCTION public.set_ecmrs_updated_at();

REVOKE EXECUTE ON FUNCTION public.set_ecmrs_updated_at() FROM PUBLIC, anon, authenticated;

REVOKE DELETE ON public.ecmrs FROM anon, authenticated;
REVOKE UPDATE ON public.ecmrs FROM anon, authenticated;
GRANT UPDATE (status, updated_at) ON public.ecmrs TO anon, authenticated;
