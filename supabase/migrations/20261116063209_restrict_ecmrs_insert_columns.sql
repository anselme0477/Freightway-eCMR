/*
# Restrict e-CMR insert columns

1. Modified Table
- `ecmrs`: preserves all existing rows and columns.

2. Security changes
- Anonymous and authenticated clients may insert only the driver-submission fields used by the application: reference number, vehicle details, driver name, status, cargo details, uploaded document URL, and captured coordinates.
- Signature reference columns remain readable but cannot be written through the public Data API until a dedicated signature workflow is added.
- Existing SELECT access, status-only UPDATE access, no-DELETE access, and realtime configuration remain unchanged.

3. Important notes
- This migration changes privileges only and does not remove data.
- Database defaults continue to provide the identifier and timestamps.
*/

REVOKE INSERT ON public.ecmrs FROM anon, authenticated;
GRANT INSERT (
  reference_number,
  truck_license_plate,
  trailer_license_plate,
  driver_name,
  status,
  cargo_details,
  document_url,
  location_lat,
  location_lng
) ON public.ecmrs TO anon, authenticated;
