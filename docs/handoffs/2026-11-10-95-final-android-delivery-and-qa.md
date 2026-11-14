# 2026-11-10 Handoff 95 · Final Android delivery and QA

Project: `C:\Users\南金林\Desktop\Visual Vocab`
App: Visual Vocab / 词光
Cloud app: `app-khmhom`
Scope: final polish, release verification, and APK delivery. Preserve the existing working tree and the user's established GitHub account isolation.

## 1. User-side acceptance

- The user supplied a live screenshot on 2026-11-10 showing the authenticated home screen.
- The dashboard's total vocabulary counter reads **6,529**.
- The user explicitly confirmed the app has no visible problem and requested overall finishing plus the APK.
- This is user-side evidence that the logged-in 6,529-word path is working in the actual browser session.
- No redesign was made; the existing visual identity and page structure were retained.

## 2. Local regression and production build

- Host used: `LAPTOP-SD9M89R4`; project path unchanged.
- `npm test`: PASS, 43/43.
- `npm run build`: PASS; TypeScript + Vite production build (1,629 modules).
- `npm run check:redbook-schema`: PASS, all 100 public sample entries.
- `npm run check:atlas`: PASS; 7,298 words, 14,596 examples, 7,298 illustrations, all UK/US/sentence audio 7,298, IELTS sentence audio 1,011, 0 errors. Existing warnings: 24 headword-not-in-example.
- `git diff --check`: PASS; only normal LF-to-CRLF warnings.
## 3. Responsive and live-site checks

- Live app returned HTTP 200 and the PWA manifest returned HTTP 200.
- Headless viewport widths checked: 360, 390, 430, and 768 px; document/body width matched viewport at every width, with no horizontal overflow.
- The browser test reported no JavaScript page errors, console errors, or HTTP 4xx/5xx responses. One metrics request was aborted during page shutdown and is not an app failure.
- The user's authenticated screenshot is the authoritative check for the 6,529-word signed-in screen; the automated headless session was not authenticated.

## 4. APK release identity and integrity

- Delivered binary: `output/android/VisualVocab-1.0.0.apk`.
- Size: 964,938 bytes.
- SHA-256: `486b6fb48efdcee699a9e3cc1f3f03bdc45b7d75b0ad37c94018391746403459`.
- Android package: `com.njl.visualvocab`; version `1.0.0`, versionCode `1`; minSdk 24; targetSdk 36.
- AAPT badging confirms package, Chinese app label `词光 Visual Vocab`, and launcher activity. (The APK was copied to an ASCII-only temporary path first because aapt on this host cannot parse a ZIP path containing the Chinese Windows username.)
- `apksigner verify --verbose --print-certs`: PASS; APK Signature Scheme v2 verified.
- `zipalign -c -v 4`: PASS.
- APK signer SHA-256 fingerprint matches both local and live `/.well-known/assetlinks.json`.
- Live APK download returned HTTP 200 and 964,938 bytes; downloaded SHA-256 exactly matches the local APK.
- The APK is a Trusted Web Activity wrapper pointing to the live AppDeploy hostname. The cloud web app updates independently; no Android wrapper code changed, so rebuilding an identical 1.0.0 wrapper would add no value. The validated signed APK is retained.
- `adb devices` reports no attached Android device; physical installation/launch is not claimed as tested.

## 5. Release endpoint and deployment boundary

- Direct APK download: https://app-khmhom.v2.appdeploy.ai/resources/VisualVocab-1.0.0.apk
- App/login URL: https://app-khmhom.v2.appdeploy.ai/
- AppDeploy current valid snapshot remains `v10 / 1794311245129`; user screenshot confirms the signed-in 6,529-word experience.
- AppDeploy account monthly credits show 789.397 available, but the separate daily Free-tier budget is below the 16-credit deployment minimum. New deployments are paused until `2026-11-11T00:00:00Z` (2026-11-11 08:00 Beijing).
- No deployment retry, rollback, source overwrite, Git commit, or GitHub push was performed.
- The existing TWA APK is already live and verified; the APK download itself does not require another deployment.
- Preserve the Redbook/APKG personal-study rights boundary from handoff 94. Do not expand account distribution or publish the private corpus to static resources/GitHub without written rights permission.

## 6. Next continuation

- If the user later requests cloud metadata polish, update the stale 100-word wording in `index.html` and `public/manifest.webmanifest`, then deploy after the daily AppDeploy reset. The visible About page already distinguishes the 100-word guest sample from the authenticated 6,529-word catalogue.
- For now, the requested APK is ready to install; ask the user only for real-device installation feedback if they want a physical-device acceptance check.
