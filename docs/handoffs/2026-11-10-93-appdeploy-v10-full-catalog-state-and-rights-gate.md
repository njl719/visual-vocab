# 2026-11-10 Handoff 93 · AppDeploy v10 full-catalogue state and rights gate

## 1. Continuation and authorization

- Project: `C:\Users\南金林\Desktop\Visual Vocab`
- Existing AppDeploy app: `app-khmhom`; AppDeploy account: `njl`.
- The user explicitly authorized a protected cloud release for signed-in users, retaining the existing maximum of 30 member accounts, with no public static corpus and no GitHub upload.
- This handoff records the live state found during continuation; it does not claim this turn initiated the deployment.

## 2. Current AppDeploy state

- Live URL: https://app-khmhom.v2.appdeploy.ai/
- Latest snapshot: `v10 / 1794311245129`, timestamp `2026-11-10T11:47:25.129Z`.
- Previous snapshot: `v9 / 1794311169812`.
- AppDeploy reports `ready`; latest QA snapshot has frontend errors 0 and network errors 0, with desktop/mobile screenshots.
- Backend logs contain two `HTTP 401 Unauthorized` entries for `GET /api/vocab/catalog` and `GET /api/vocab/catalog/0`. These match the signed-out probes in the guest-boundary test; they do not prove a successful signed-in retrieval.
- No real signed-in member session was available in this continuation. Full 27-chunk retrieval, live sign-out, and cross-device progress restoration remain unverified end-to-end.

## 3. Local catalogue and payload integrity

- Catalogue: `.local/redbook-2027/app-catalog-6529.json`; build report: `.local/redbook-2027/app-catalog-build-report.json`.
- Payload: `.local/appdeploy-payload/backend/redbook-catalog-0.ts` through `redbook-catalog-4.ts`, plus `redbook-catalog-payload.ts` and `index.ts`.
- Independent read-only Node verification: 6,529 rows; 6,529 unique IDs; 6,529 unique normalized headwords.
- Catalogue SHA-256: `c07c8da97965b3c74f40e7f605a099aeb21608c35c362e019f77523989d2b7b7`, exact match to build report.
- Five payload parts reconstruct to 1,993,378 compressed bytes; compressed SHA-256 `35c8d3f421298090fd9c739c104436df867c05a499539280cf825581d50f4a84`, exact match to build report.
- Decompression/JSON parsing pass; payload contains exactly 6,529 words. All 100 existing sample IDs are present (100/100).
- Build report records 9,614 examples, 6,377 extracted meanings, 4,857 UK and 4,857 US audio mappings, and 736 illustrated words.

## 4. Deployed access and privacy implementation

- Latest remote source snapshot `1794311245129` contains `backend/index.ts` and the five backend payload parts.
- Both full-catalogue routes use `requireAuth()`; each calls `ensureMember`; `MAX_MEMBERS = 30`.
- Chunk size is 250 words, 27 chunks total.
- Private responses set `Cache-Control: private, no-store, max-age=0` and `Vary: Authorization`.
- Frontend checks `auth.getUser()`, then calls `POST /api/join` before consulting the shared IndexedDB full-catalogue cache.
- Full-catalogue cache is schema/count/ID/order validated.
- Sign-out calls `auth.signOut()`, stops cloud watchers, then reloads; boot falls back to the 100-word sample.
- Service Worker bypasses `/api/`, `/__appdeploy/`, and `/auth/`; it does not cache private API responses.
- `public/redbook/catalog.json` remains the 100-word sample. Remote `public/**` search found no 6,529-word payload; payload modules are backend-only.
- Dataset ID `redbook-2027-sample-100` and the 100 sample IDs remain unchanged for progress continuity.

## 5. Rights clearance: unresolved and material

- `docs/WORDLIST_AUDIT.md` says the APKG and all extracted source-derived content must remain under `.local/`, and says not to publish the full dictionary fields, copyrighted exam examples, audio, or derivatives.
- `.local/redbook-2027/source-manifest.json` describes the source as `Private personal study source only`; the repository MIT license does not grant redistribution rights to book-derived or third-party content.
- The source is the community-maintained `CHNragdoll/anki-pipeline` 2027 Redbook APKG release. Its `LICENSE` is MIT, but its README labels this as the original-code license; no separate content licence for the APKG, Redbook-derived fields, exam examples, or audio was found.
- The connected conversation/Gmail/file search found no written publisher, rights-holder, or APKG-author permission for redistribution to up to 30 signed-in accounts.
- The user's AppDeploy authorization is explicit, but it is not third-party rights-holder permission.

**Operational boundary:** do not announce, share, or invite additional accounts to the full-catalogue release until the relevant redistribution permission is documented. Do not upload this corpus to GitHub or public static resources.

## 6. Worktree and change boundary

- Existing local working-tree modifications were present before this handoff; they were not reset, cleaned, staged, committed, or pushed.
- Catalogue and payload hashes were read-only verified. No APKG or catalogue source files were modified.
- No AppDeploy rollback or additional deployment was performed during this continuation.

## 7. Next gate

1. Obtain written permission covering the Redbook-derived dictionary fields, exam examples, audio, and intended signed-in audience.
2. If permission is confirmed, test with a real authenticated member: join slot, fetch all 27 chunks, verify 6,529 rows/order, confirm existing progress, then sign out and verify the 100-word guest fallback.
3. If permission is unavailable, restore the prior 100-word-only snapshot `v8 / 1794293574138` and keep the 6,529-word corpus local for personal study.
4. Do not claim the signed-in end-to-end path is complete until a real authenticated session has passed it.
