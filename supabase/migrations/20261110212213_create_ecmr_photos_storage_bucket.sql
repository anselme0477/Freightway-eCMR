/*
# Create public storage bucket for e-CMR photos

1. New Storage
- `ecmr-photos` bucket for photos and PDFs the driver attaches to an e-CMR.
- Files are limited to 10 MB and to JPEG, PNG, WebP, or PDF.

2. Security
- Anonymous and signed-in clients may upload new files to this bucket only.
- No update or delete policies are created, so uploaded files cannot be overwritten or removed from the app.
- The bucket is public so the dispatcher can open a photo from its stored link. Files are stored under random unique names, so links cannot be guessed.
*/

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'ecmr-photos',
  'ecmr-photos',
  true,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "ecmr_photos_anon_upload" ON storage.objects;
CREATE POLICY "ecmr_photos_anon_upload" ON storage.objects
FOR INSERT
TO anon, authenticated
WITH CHECK (bucket_id = 'ecmr-photos');
