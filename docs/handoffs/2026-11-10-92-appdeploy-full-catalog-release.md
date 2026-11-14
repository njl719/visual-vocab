# 2026-11-10 Handoff 92 · Authorized AppDeploy full-catalogue release

## Authorization

The user explicitly approved deploying the complete 6,529-word Redbook-derived catalogue to the existing AppDeploy app, restricted to authenticated users and the existing 30-member cap. Target app: `app-khmhom` (njl AppDeploy connection). Existing rollback snapshot: `v8 / 1794293574138`.

## Implementation checklist

- Keep the public 100-word sample at `public/redbook/catalog.json` unchanged.
- Add the private compressed 6,529-word payload only to backend source modules; do not add it to `public/`, `dist/`, or GitHub.
- Add `requireAuth()`-protected manifest and chunk routes; call the existing `ensureMember`/30-slot gate on every request.
- Serve 250 words per chunk (27 chunks), validate chunk indices, verify schema/count/word order, and set `Cache-Control: private, no-store` plus `Vary: Authorization`.
- Load the full catalogue only after `auth.getUser()` and a successful live `/api/join` membership check. Check membership before consulting the shared IndexedDB cache.
- If signed out or the 30-member cap is full, fall back to the public 100-word sample.
- On sign-out, reload the app so the in-memory full catalogue is discarded; a later signed-in session must pass the membership gate again.
- Preserve the dataset ID and all existing sample word IDs to retain learning cards, bookmarks, and cloud progress.
- Expose Redbook order/unit and image review status; show only sample or semantically approved images.
- Update the app tests for full signed-in access, guest boundary, anonymous API rejection, and sign-out revocation.

## Preflight checklist

- [x] Existing app ID and correct AppDeploy account confirmed; no new app.
- [x] Current rollback version recorded (v8).
- [x] AppDeploy deployment instructions reviewed for `frontend+backend` / `react-vite`.
- [x] AppDeploy API and Auth SDK references reviewed.
- [x] Backend routes use the existing SDK router, `requireAuth`, `json`, and `error`.
- [x] Backend source transpiles; authentication, no-store and numeric chunk-index guards verified.
- [x] Private payload reconstructs and decompresses to exactly 6,529 words; SHA-256 matches the local build report.
- [x] Frontend production build passes; local unit suite 43/43 passes; sample schema check passes.
- [x] Deployment test JSON parses, has seven independent workflows and exactly one sanity test.
- [x] Full catalogue is absent from `dist/`; public guest catalogue remains 100 words.
- [ ] AppDeploy deployment reports ready with no frontend/backend errors.
- [ ] Live signed-out requests to both private endpoints are rejected.
- [ ] Live signed-in member retrieves all 27 chunks and 6,529 words.
- [ ] Live sign-out returns the app to the 100-word guest sample.
- [ ] Live existing progress/bookmarks remain intact.

## Current implementation status

Preflight is complete locally. The AppDeploy deployment has not yet been submitted in this handoff. Record deployment snapshot, QA results, live API checks, and any recovery action below after the release.
