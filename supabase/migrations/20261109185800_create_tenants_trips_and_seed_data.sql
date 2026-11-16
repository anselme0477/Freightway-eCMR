/*
# Create tenants, trips and trip events (e-CMR & tank transport module)

1. New Tables
- `tenants`: the company using the platform. Holds the company name, the public reporting slug, the subscription plan tier (starter / professional / enterprise) and a hashed admin key. Seeded with one demo company row that the onboarding wizard completes.
- `trips`: active and completed tank transport trips. Stores route, licence plate, ADR code, vehicle type, planned distance, status, tank data (seal numbers, pressure, temperature), EFTCO certificate file name and completion time.
- `trip_events`: an append-only log of driver milestones (arrived, loading started, process finished, departed) with UTC timestamps and GPS coordinates. Each milestone can be logged once per trip.

2. Security
- Row level security enabled on all three tables.
- `tenants`: the public can read only non-sensitive columns (id, name, slug, plan, created_at). The admin key hash column is never granted to the public API.
- `trips` and `trip_events`: the app has no sign-in screen, so anon and authenticated roles can read and write. Events can only be added to trips that are still active, and events are never updated or deleted.

3. Seed data
- One demo tenant (enterprise plan) and a set of active and completed trips with timestamps relative to the migration time, so the waiting-time and emissions views have realistic data.

4. Notes
- No columns are dropped or changed by this migration.
- Seed rows use fixed identifiers and ON CONFLICT guards, so re-running the migration is safe.
*/

CREATE TABLE IF NOT EXISTS tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE,
  plan text NOT NULL DEFAULT 'starter' CHECK (plan IN ('starter', 'professional', 'enterprise')),
  admin_key_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;

GRANT SELECT (id, name, slug, plan, created_at) ON tenants TO anon, authenticated;

DROP POLICY IF EXISTS "public_read_tenant_profile" ON tenants;
CREATE POLICY "public_read_tenant_profile" ON tenants FOR SELECT
  TO anon, authenticated USING (true);

INSERT INTO tenants (id, name, plan)
VALUES ('00000000-0000-0000-0000-000000000001', 'Demo Logistics Company', 'enterprise')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  origin text NOT NULL,
  destination text NOT NULL,
  plate text NOT NULL,
  adr_code text NOT NULL,
  vehicle_type text NOT NULL CHECK (vehicle_type IN ('rigid_diesel', 'artic_diesel', 'rigid_electric', 'artic_hybrid')),
  distance_km numeric(9,1) NOT NULL CHECK (distance_km > 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
  seal_numbers text,
  pressure_bar numeric(6,2),
  temperature_c numeric(5,2),
  eftco_certificate_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS trip_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('arrived', 'loading_started', 'process_finished', 'departed')),
  occurred_at timestamptz NOT NULL,
  latitude double precision,
  longitude double precision,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (trip_id, event_type)
);

CREATE INDEX IF NOT EXISTS trip_events_trip_id_idx ON trip_events (trip_id);
CREATE INDEX IF NOT EXISTS trips_status_idx ON trips (status);

ALTER TABLE trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE trip_events ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON trips TO anon, authenticated;
GRANT SELECT, INSERT ON trip_events TO anon, authenticated;

DROP POLICY IF EXISTS "anon_select_trips" ON trips;
CREATE POLICY "anon_select_trips" ON trips FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_trips" ON trips;
CREATE POLICY "anon_insert_trips" ON trips FOR INSERT
  TO anon, authenticated WITH CHECK (status = 'active' AND completed_at IS NULL);

DROP POLICY IF EXISTS "anon_update_trips" ON trips;
CREATE POLICY "anon_update_trips" ON trips FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_select_trip_events" ON trip_events;
CREATE POLICY "anon_select_trip_events" ON trip_events FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_trip_events" ON trip_events;
CREATE POLICY "anon_insert_trip_events" ON trip_events FOR INSERT
  TO anon, authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM trips t WHERE t.id = trip_events.trip_id AND t.status = 'active')
  );

INSERT INTO trips (id, origin, destination, plate, adr_code, vehicle_type, distance_km, status, created_at) VALUES
  ('10000000-0000-0000-0000-000000000001', 'Rotterdam, NL', 'Ludwigshafen, DE', 'TK-482-LB', 'UN1203 (3)', 'artic_diesel', 420.0, 'active', now() - interval '3 hours'),
  ('10000000-0000-0000-0000-000000000002', 'Antwerp, BE', 'Lyon, FR', 'AB-ZX-420', 'UN1268 (3)', 'artic_hybrid', 880.5, 'active', now() - interval '5 hours'),
  ('10000000-0000-0000-0000-000000000003', 'Gdansk, PL', 'Berlin, DE', 'WE 4471K', 'UN1830 (8)', 'rigid_diesel', 430.0, 'active', now() - interval '1 hour'),
  ('10000000-0000-0000-0000-000000000004', 'Constanta, RO', 'Sofia, BG', 'CT 27 BXM', 'UN1789 (8)', 'rigid_electric', 310.0, 'active', now() - interval '7 hours'),
  ('10000000-0000-0000-0000-000000000011', 'Hamburg, DE', 'Vienna, AT', 'HH-TQ 881', 'UN1202 (3)', 'artic_diesel', 1020.0, 'completed', now() - interval '20 days'),
  ('10000000-0000-0000-0000-000000000012', 'Lyon, FR', 'Turin, IT', 'FR-882-LT', 'UN1268 (3)', 'artic_hybrid', 330.0, 'completed', now() - interval '25 days'),
  ('10000000-0000-0000-0000-000000000013', 'Warsaw, PL', 'Prague, CZ', 'WA 5512T', 'UN1789 (8)', 'rigid_diesel', 520.0, 'completed', now() - interval '45 days'),
  ('10000000-0000-0000-0000-000000000014', 'Amsterdam, NL', 'Copenhagen, DK', 'NL-EV-310', 'UN1203 (3)', 'rigid_electric', 780.0, 'completed', now() - interval '60 days'),
  ('10000000-0000-0000-0000-000000000015', 'Madrid, ES', 'Lisbon, PT', 'M 4410 JK', 'UN1993 (3)', 'artic_diesel', 630.0, 'completed', now() - interval '80 days'),
  ('10000000-0000-0000-0000-000000000016', 'Bucharest, RO', 'Sofia, BG', 'B 77 TLR', 'UN1830 (8)', 'rigid_diesel', 330.0, 'completed', now() - interval '100 days'),
  ('10000000-0000-0000-0000-000000000017', 'Istanbul, TR', 'Izmir, TR', '34 ABC 123', 'UN1202 (3)', 'artic_diesel', 480.0, 'completed', now() - interval '130 days'),
  ('10000000-0000-0000-0000-000000000018', 'Munich, DE', 'Zurich, CH', 'M-TK 2290', 'UN1263 (3)', 'rigid_electric', 310.0, 'completed', now() - interval '160 days'),
  ('10000000-0000-0000-0000-000000000019', 'Brussels, BE', 'Dortmund, DE', 'BE-7741-XY', 'UN1047 (2)', 'artic_hybrid', 230.0, 'completed', now() - interval '190 days')
ON CONFLICT (id) DO NOTHING;

UPDATE trips SET completed_at = created_at + interval '9 hours'
WHERE status = 'completed' AND completed_at IS NULL;

INSERT INTO trip_events (trip_id, event_type, occurred_at, latitude, longitude) VALUES
  ('10000000-0000-0000-0000-000000000001', 'arrived', now() - interval '130 minutes', 51.9225, 4.4792),
  ('10000000-0000-0000-0000-000000000002', 'arrived', now() - interval '95 minutes', 51.2194, 4.4025),
  ('10000000-0000-0000-0000-000000000002', 'loading_started', now() - interval '40 minutes', 51.2194, 4.4025),
  ('10000000-0000-0000-0000-000000000004', 'arrived', now() - interval '200 minutes', 44.1733, 28.6383),
  ('10000000-0000-0000-0000-000000000004', 'loading_started', now() - interval '60 minutes', 44.1733, 28.6383),
  ('10000000-0000-0000-0000-000000000011', 'departed', now() - interval '20 days' + interval '9 hours', 53.5511, 9.9937),
  ('10000000-0000-0000-0000-000000000012', 'departed', now() - interval '25 days' + interval '9 hours', 45.7640, 4.8357),
  ('10000000-0000-0000-0000-000000000013', 'departed', now() - interval '45 days' + interval '9 hours', 52.2297, 21.0122),
  ('10000000-0000-0000-0000-000000000014', 'departed', now() - interval '60 days' + interval '9 hours', 52.3676, 4.9041),
  ('10000000-0000-0000-0000-000000000015', 'departed', now() - interval '80 days' + interval '9 hours', 40.4168, -3.7038),
  ('10000000-0000-0000-0000-000000000016', 'departed', now() - interval '100 days' + interval '9 hours', 44.4268, 26.1025),
  ('10000000-0000-0000-0000-000000000017', 'departed', now() - interval '130 days' + interval '9 hours', 41.0082, 28.9784),
  ('10000000-0000-0000-0000-000000000018', 'departed', now() - interval '160 days' + interval '9 hours', 48.1351, 11.5820),
  ('10000000-0000-0000-0000-000000000019', 'departed', now() - interval '190 days' + interval '9 hours', 50.8503, 4.3517)
ON CONFLICT (trip_id, event_type) DO NOTHING;
