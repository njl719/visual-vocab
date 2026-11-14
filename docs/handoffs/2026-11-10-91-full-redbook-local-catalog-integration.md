# 2026-11-10 Handoff 91 · Full Redbook catalogue integration

## 1. User request and final scope

The user reported that the vocabulary app still showed only 100 words and asked to fill in all already-completed words. The local development build now loads the full ordered 6,529-word Redbook catalogue. The cloud app was deliberately not changed: `docs/WORDLIST_AUDIT.md` and handoff 89 explicitly prohibit publishing the private APKG, full Redbook-derived fields, source-derived examples/audio, or derivatives to public resources/GitHub. This request did not specify a cloud publication scope or access policy, so the full corpus remains local until the user explicitly authorizes a protected cloud release.

## 2. Full catalogue contents

- 6,529 unique ordered words, book order 1–6,529; first `radiate`, last `yearning`.
- Sections: 必考词 1,853; 基础词 3,669; 超纲词 1,007.
- 6,529/6,529 entries have Chinese senses, POS, unit, UK IPA and US IPA.
- 9,614 English example records are available; 1,672 words have no example in the joined sources.
- Pronunciation audio mappings: 4,857 UK and 4,857 US. The remaining 1,672 retain IPA but have no mapped audio.
- Meaning provenance: 6,377 automatically extracted; 47 reviewed from dictionary evidence; 5 reviewed from source examples; 100 project-authored sample meanings. The 6,377 extracted meanings still require item-by-item human review.
- Illustrations: 100 existing curated sample images + 636 semantically approved GitHub images = 736 usable images.
- GitHub image review states: 636 approved (PASS or PASS WITH NOTE), 4,025 pending, 97 HOLD, 1,671 unmatched. Pending/HOLD/unmatched images are not shown.
- Non-sample generated memory cues were intentionally excluded after runtime review found nonsensical cues (e.g. `algorithm` had a percent-sign/dice cue). Only the curated sample's own hints remain.

## 3. Source and attribution

- Private Redbook source remains under `.local/redbook-2027/`; source APKG SHA-256 is recorded in `docs/WORDLIST_AUDIT.md`.
- Reused public images/audio come from `designfuchen/word-atlas`, pinned commit `c70d57d2b697f4de6ad512c62ba9495c4e5dc61c`, CC BY 4.0.
- About page attribution now names `Word Atlas contributors · designfuchen/word-atlas`, CC BY 4.0, and the pinned commit.
- GitHub images are only enabled when the image audit says PASS or PASS WITH NOTE. CDN HEAD checks for `during.webp` and `during` UK audio returned HTTP 200.

## 4. Implementation

- Builder: `scripts/build_redbook_full_catalog.mjs`.
- Local catalogue: `.local/redbook-2027/app-catalog-6529.json` (Git-ignored).
- Build report: `.local/redbook-2027/app-catalog-build-report.json`.
- Backend payload draft: `.local/appdeploy-payload/backend/`, gzip payload split into five TypeScript parts plus `redbook-catalog-payload.ts`; compressed size 1,993,378 bytes.
- Staged backend draft: `.local/appdeploy-payload/backend/index.ts`. It defines `requireAuth`-protected manifest/chunk routes, uses the existing 30-member gate, and returns 250 words per chunk (27 chunks total). It has only been syntax-transpiled and payload-integrity checked; it has NOT been deployed.
- Frontend `src/atlas/data.ts` loads the complete catalogue from a private Vite dev route locally, or from the staged protected AppDeploy API in production. It caches the complete catalogue in IndexedDB and validates schema, count, unique IDs, nonempty senses and exact book order.
- Existing dataset ID `redbook-2027-sample-100` and the 100 sample word IDs are preserved, so the prior sample's learning cards/bookmarks/cloud progress remain keyed identically.
- Production guest path remains the original 100-word sample. Production authenticated path is designed to request the full catalogue, but the protected backend routes are not deployed yet.
- Atlas/entry UI now displays 6,529 total results, Redbook order/unit/section, and explicit image review badges. The About and Me pages disclose image/meaning review state and local-vs-cloud behavior.
- `tests/tests.json` now distinguishes the 100-word guest boundary from the authenticated full-catalogue flow. Its guest negative test uses `algorithm` (not `abandon`, which is actually in the existing 100-word sample).

## 5. Verification

- `npm run build`: PASS (TypeScript + Vite).
- `npm test`: 43/43 PASS.
- `npm run check:redbook-schema`: PASS for all 100 public sample entries.
- `git diff --check`: PASS; Git emitted only existing LF→CRLF working-copy warnings.
- Backend draft TypeScript transpilation: PASS.
- Gzip payload reconstructed from all five parts, decompressed and JSON-validated: 6,529 words; compressed SHA-256 matches build report.
- Local Vite route `/local/redbook/full-catalog.json`: HTTP 200, 6,529 entries, `Cache-Control: private, no-store`.
- Local Playwright desktop test: 6,529 results; `algorithm` is searchable at book order 1,956 with meaning/IPA/unit; `during` loads its approved 512×512 GitHub image; `radiant` shows a pending badge and no unreviewed remote image; no browser errors.
- Local Playwright mobile viewport: 6,529 results, no horizontal overflow, no browser errors.
- Local homepage: HTTP 200. `dist/` contains no full-catalogue JSON; `.local` catalogue and payload files are Git-ignored.

## 6. Cloud and privacy boundary

- No AppDeploy deployment, resource upload, GitHub commit, or push occurred in this handoff.
- The deployed app remains the 100-word sample recorded in handoff 89. The local full catalogue is not copied into `dist/`, `public/`, or the GitHub repository.
- Before cloud release, the user must explicitly authorize uploading the full Redbook-derived catalogue to AppDeploy and confirm the intended account-access scope. The prepared implementation uses authenticated members only, the existing 30-account cap, protected chunk endpoints, and no public static catalogue. This is a technical access boundary, not a substitute for third-party content rights clearance.

## 7. Next action

1. The local full-catalogue preview is available at `http://127.0.0.1:5188/#/atlas` on the connected Lenovo while its Vite process remains running.
2. Ask the user whether to authorize a protected AppDeploy cloud release of the complete 6,529-word Redbook-derived catalogue, restricted to signed-in members under the existing 30-account cap. Do not deploy before explicit confirmation.
3. If cloud release is not authorized, keep the full corpus local and the cloud guest experience at 100 words; continue the separate GitHub image-source review from handoff 90 / Batch57 without activating unreviewed assets.
4. Do not commit, push, reset, clean, or modify production image assets as part of this catalogue handoff.