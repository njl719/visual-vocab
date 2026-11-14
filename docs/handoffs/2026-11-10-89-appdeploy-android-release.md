# 2026-11-10 Handoff 89 · AppDeploy release + Android APK

## 1. 本轮交付

- 原 AppDeploy 应用继续使用：`app-khmhom`，没有新建重复应用。
- 线上地址：`https://app-khmhom.v2.appdeploy.ai/`。
- 本轮快照：`1794293574138`；部署状态 `ready`。
- AppDeploy QA：frontend errors = 0，backend errors = 0，network errors = 0；移动端和桌面端 QA 均生成截图。
- About 页面新增 Android APK 下载入口，链接为 `/resources/VisualVocab-1.0.0.apk`。
- APK 已作为 AppDeploy resource 上传并 live binding；HTTP 200，MIME `application/vnd.android.package-archive`，964,938 bytes。
- 线上 APK 与本地签名 APK SHA-256 完全一致：`486b6fb48efdcee699a9e3cc1f3f03bdc45b7d75b0ad37c94018391746403459`。

## 2. Android release identity

- Package: `com.njl.visualvocab`
- Label: `词光 Visual Vocab`
- Version: `1.0.0` / versionCode `1`
- minSdk: 24; targetSdk: 36; compileSdk: 36
- Signing keystore: `D:\\Android\\VisualVocabTWA\\visual-vocab-release.keystore`
- Signing alias: `visualvocab`
- Certificate SHA-256: `A2:77:4A:4B:95:FC:8D:0F:F1:B1:F1:EE:38:A7:6A:2B:EF:68:C9:BF:91:18:87:9E:6B:36:A9:36:9C:36:0C:6E`
- Live `/.well-known/assetlinks.json` returns HTTP 200 and its package/fingerprint exactly matches the signed APK.
- `apksigner verify --verbose --print-certs` passes; v2 signature verified.
- `aapt dump badging` confirms package, version, application label and launcher activity.
- APK copies:
  - `output/android/VisualVocab-1.0.0.apk`
  - `public/resources/VisualVocab-1.0.0.apk`
  - build source: `D:\\Android\\VisualVocabTWA\\app\\build\\outputs\\apk\\release\\app-release.apk`
- Signing secrets remain local; never copy them into the repository, AppDeploy resources, or handoff.

## 3. Runtime and deployment verification

- Mobile browser viewport 390×844: page loaded, login button present, About page shows the APK download link; no JS console errors or HTTP 4xx/5xx observed.
- APK download endpoint fetched back from AppDeploy; downloaded bytes SHA-256 equals local APK.
- Live PWA manifest HTTP 200; Service Worker previously observed activated with shell cache.
- Live assetlinks HTTP 200.
- Google, X and email login methods are configured and the login entry point is present. OAuth provider redirect UI was exercised, but no real user account was authenticated in this run; end-to-end signed-in cloud sync across two physical devices remains unverified.
- Backend health endpoint is healthy; unauthenticated progress reads are rejected as expected by `requireAuth`.
- No Android device was attached (`adb devices` empty); physical install/launch remains to be checked on the user's phone.
- Bubblewrap PageSpeed validator could not reach Google's PageSpeed Insights API. This is a validator service failure, not a local build failure; PWA/TWA properties were checked directly.

## 4. Local verification

- `npm test`: 43/43 passed.
- `npm run build`: passed (TypeScript + Vite).
- `npm run check:atlas`: 7,298 words; 14,596 examples; 7,298 illustrations; 7,298 UK audio; 7,298 US audio; 7,298 sentence audio; 1,011 IELTS sentence audio; 0 errors. Existing warnings: 24 headword-not-in-example.
- `npm run check:redbook-schema`: all 100 public sample entries passed.
- `git diff --check`: passed after the About-page edit.
- Local source edit: `src/pages/About.tsx` adds the download link. No reset, clean, commit, or GitHub push was performed.

## 5. Deployment boundary: do not misreport full corpus

- Current AppDeploy user-facing content remains the approved 100-word Redbook sample and its 6.5 MB media pack.
- The private 6,529-word Redbook-derived corpus, APKG, source-derived exam examples/audio and unreviewed expansion batches remain under `.local/`; `docs/WORDLIST_AUDIT.md` explicitly says not to publish the full APKG, full derived dictionary fields, copyrighted examples or derivatives. This release did not upload those files.
- The separate 7,298-word open Atlas dataset and its media exist locally under `public/atlas/` with CC BY 4.0 attribution requirements, but the current AppDeploy app's active boot path uses `loadPrivateAtlas()` for the 100-word sample; the full open Atlas assets are not currently integrated into the deployed experience.
- The app's About page correctly discloses that only the 100-word sample is online. Do not change this statement unless the actual deployed dataset changes and the rights boundary is re-audited.

## 6. Address / IP

- Login URL (use this hostname): `https://app-khmhom.v2.appdeploy.ai/`.
- Current DNS A records: `3.169.183.19`, `3.169.183.25`, `3.169.183.116`, `3.169.183.126`. These are CDN edge addresses, not a dedicated static application IP. Direct-IP login is not supported reliably because TLS and OAuth depend on the hostname.
- Connected laptop WLAN IP observed: `10.124.158.181`; this is private LAN-only and no local preview server was left running.

## 7. Next continuation

1. On the user's Android phone, install the APK and verify launch, sign-in, offline cache and download/update behavior.
2. Complete a real sign-in and compare one progress mutation on a second device; do not claim cross-device sync is end-to-end verified until this passes.
3. Continue image sourcing from the exact Batch56 handoff (88); preserve semantic QA, source attribution, and disabled-by-default candidate packages.
4. Keep the full Redbook corpus private unless the user explicitly authorizes a specific cloud publication scope and account-access policy.
5. Preserve all current uncommitted changes and the read-only GitHub permission boundary. Do not push.
