# 2026-11-10 Handoff 94 · Full-catalog login path and release audit

Project: `C:\Users\南金林\Desktop\Visual Vocab`
Scope: continue the existing Visual Vocab project; preserve all pre-existing working-tree changes.

## 1. Current cloud state

- Existing AppDeploy app: `app-khmhom`, account `njl`; no duplicate app created.
- Live URL: https://app-khmhom.v2.appdeploy.ai/
- Current snapshot: `v10 / 1794311245129`; AppDeploy status `ready`.
- Backend contains the private 6,529-word compressed payload in five modules.
- Backend manifest/chunk API: `GET /api/vocab/catalog` and `GET /api/vocab/catalog/:index`; 250 words/chunk, 27 chunks.
- Both routes call `requireAuth()` and the existing `ensureMember` 30-slot gate.
- Frontend boot calls `auth.getUser()`; signed-out or capacity-full users deliberately fall back to the public 100-word sample.
- The top-bar action is labelled `登录解锁全词库`; after successful login and membership admission the app requests all 27 chunks.
- This explains the visible 100-word guest experience; it does not mean the 6,529-word payload is missing from the deployed backend.

## 2. Independent local data checks

- Private catalogue: `.local/redbook-2027/app-catalog-6529.json`.
- Count = 6,529; unique IDs = 6,529; unique normalized headwords = 6,529.
- Ordered endpoints: first `radiate`, last `yearning`.
- Catalogue SHA-256: `c07c8da97965b3c74f40e7f605a099aeb21608c35c362e019f77523989d2b7b7`.
- Five payload parts reconstruct to 1,993,378 compressed bytes; decompressed count = 6,529.
- Payload SHA-256: `35c8d3f421298090fd9c739c104436df867c05a499539280cf825581d50f4a84`.
- All 100 public sample IDs are present in the full catalogue (100/100).
- `public/redbook/catalog.json` and `dist/redbook/catalog.json` remain 100-word guest samples; no full-catalogue JSON is present in `dist/`.
## 3. Live endpoint and access-control verification

- Correct AppDeploy API origin is `https://api-v2.appdeploy.ai/app/app-khmhom`; the custom app hostname serves the static SPA fallback for raw `/api/*` paths.
- Live `GET /api/health`: HTTP 200, `{ok:true, app:"wordlight", maxMembers:30}`.
- Unauthenticated live `GET /api/vocab/catalog`: HTTP 401, `{"error":"Unauthorized"}`.
- Unauthenticated live `GET /api/vocab/catalog/0`: HTTP 401, `{"error":"Unauthorized"}`.
- These live 401s confirm the full catalogue endpoints are not exposed to signed-out visitors.
- No real authenticated user session was available in this run; successful 27-chunk retrieval and sign-out revocation remain unverified end-to-end.

## 4. Build and regression verification

- `npm test`: PASS, 43/43.
- `npm run build`: PASS; TypeScript and Vite production build completed.
- `npm run check:redbook-schema`: PASS for all 100 public sample entries.
- `npm run check:atlas`: PASS; 7,298 words, 14,596 examples, 7,298 illustrations, UK/US/sentence audio all 7,298, 1,011 IELTS sentence recordings, 0 errors; 24 existing headword-not-in-example warnings.
- `git diff --check`: PASS; only existing LF-to-CRLF working-copy warnings.
- Existing worktree modifications and untracked handoffs were preserved; no reset, clean, stage, commit or push.

## 5. Android APK

- Existing APKs: `output/android/VisualVocab-1.0.0.apk` and `public/resources/VisualVocab-1.0.0.apk`.
- Both files: 964,938 bytes; SHA-256 `486b6fb48efdcee699a9e3cc1f3f03bdc45b7d75b0ad37c94018391746403459`.
- Live download: https://app-khmhom.v2.appdeploy.ai/resources/VisualVocab-1.0.0.apk
- Live APK HEAD: HTTP 200, MIME `application/vnd.android.package-archive`, length 964,938 bytes.
- `adb devices` found no attached Android device; physical install/launch is not claimed as verified.

## 6. IP and login address

- Login URL remains https://app-khmhom.v2.appdeploy.ai/ .
- System DNS currently returned `3.169.183.19`, `3.169.183.126`, `3.169.183.25`, `3.169.183.116`.
- Resolver 1.1.1.1 returned `54.239.180.98`, `54.239.180.114`, `54.239.180.61`, `54.239.180.101`.
- These are dynamic CDN edge addresses, not a dedicated static IP; TLS/OAuth login must use the hostname.

## 7. Rights and release boundary

- `.local/redbook-2027/source-manifest.json` explicitly says `Private personal study source only`.
- Upstream `CHNragdoll/anki-pipeline` MIT licence covers repository code, not automatically Redbook-derived definitions, examples, audio or derivatives.
- No written redistribution permission was found for the APKG-derived corpus and a 30-account audience. The user's AppDeploy approval does not replace rights-holder permission.
- Do not broaden access, invite additional accounts, publish static copies, or upload this corpus to GitHub until written rights permission is documented.
- AppDeploy daily credits are below the 16-credit deployment minimum; new deployments are paused until 2026-11-11 00:00 UTC (08:00 Beijing). No new deployment or rollback was attempted.

## 8. Next action

1. User opens the login URL and clicks `登录解锁全词库`; after login, verify the word count shows 6,529.
2. If it still shows 100, capture the top-bar account state and the `我的 → 账号与跨设备同步` status; do not send passwords or verification codes.
3. Before any multi-account sharing, provide written permission covering the Redbook-derived dictionary fields, exam examples and audio, or keep the content strictly within the authorized personal-study scope.
4. Do not claim authenticated retrieval, cross-device sync or physical APK installation until those live checks pass.
