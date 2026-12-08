# Milestone H — PDF order import & Google Calendar links

Run in Supabase SQL Editor:

`supabase/migrations/20261208230000_milestone_h_integrations.sql`

## PDF import (Pro/Enterprise)

- **New CMR** modal → upload client transport order PDF
- `pdfjs-dist` extracts text in the browser; heuristics fill reference, plates, weights, ADR UN, places
- Import logged in `ecmr_import_log` (audit only — no file stored)

Always review fields before saving the draft.

## Google Calendar (Pro/Enterprise)

- `#settings` → **Integrations** → enable calendar buttons
- Dispatcher drawer → **Add loading / delivery event** opens Google Calendar with prefilled template URL (no OAuth)

Dates parsed from CMR box 3–4 when they contain `YYYY-MM-DD` or `DD.MM.YYYY`.

## Dependency

`pdfjs-dist` added to `package.json` for text extraction.

## Smoke test

1. Run SQL migration.
2. Plan **Professional** → create CMR → import sample PDF → verify suggested fields.
3. Enable calendar in Integrations → open drawer → calendar links open Google.

## Not in this slice

- Cloud OCR / LLM extraction
- Two-way Google Calendar OAuth sync