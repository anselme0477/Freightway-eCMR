# Milestone D — driver offline hardening + PWA (Android-ready web)

No Supabase migration required.

## What changed

- **Real offline detection** via `navigator.onLine` (plus optional offline simulation toggle).
- **Outbox sync** uploads queued e-CMRs to Supabase (fixes prior behavior that only updated local state).
- **Photo persistence** in the outbox (base64) so document photos survive offline queue.
- **Signature outbox** when signing offline or when save fails without network.
- **Audit queue** flushes with the same **Sync now** / reconnect flow.
- **PWA**: `manifest.webmanifest`, `sw.js`, installable from Chrome on Android (“Add to Home screen” opens `#driver`).

## Smoke test

1. **Driver** → turn on **Offline simulation** → submit e-CMR with photo → success “saved on device”.
2. Turn simulation **off** (or restore Wi‑Fi) → **Sync now** → row appears on **Dispatcher dashboard**.
3. On Android Chrome → menu → **Install app** / **Add to Home screen** → opens driver route.
4. Sign flow offline → message that signature will sync → sync when online.

## Android native app

This milestone prepares the **web driver PWA**. A dedicated Capacitor/React Native app remains a later product step (same Supabase backend).