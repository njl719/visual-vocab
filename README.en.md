# Visual Vocab · 词光

![Visual Vocab · 6,529 Illustrated Words for 2027 Postgraduate English](docs/assets/banner.jpg)

**See it. Hear it. Recall it. Review it when it matters.**

A visual vocabulary learning app built around illustrated word cards, active recall, UK/US pronunciation, and FSRS-6 spaced repetition.

[Live app (open, no login)](https://njl719.github.io/visual-vocab/) · [Android APK v1.1.0](https://github.com/njl719/visual-vocab/releases/latest) · [简体中文](README.md) · [Project overview](docs/PROJECT_OVERVIEW.md)

> The `main` branch of [`njl719/visual-vocab`](https://github.com/njl719/visual-vocab) stores application source, open Word Atlas data, build/verification scripts, tests, and documentation (excluding `.local/`, `public/redbook/`, `appdeploy.auth-login.json`, and signing keys). The live public web app hosted on GitHub Pages (`gh-pages`) provides free, login-free access to all **6,529** illustrated words with UK/US pronunciation.

## Current product status

- **Public web app**: <https://njl719.github.io/visual-vocab/> (no login required, instant access to all **6,529** words).
- **Full visual, audio & study coverage**: **6,529 / 6,529** illustrated words (`100` sample-pack WebPs + `3,737` CC BY 4.0 Word Atlas WebPs + `2,692` curated/project-authored 512×512 WebPs; by origin: `3,788` Word Atlas + `196` open-license photos + `2,545` project-original artworks), **6,529 / 6,529** UK & US pronunciations (`4,879` Word Atlas + `1,650` local supplement), **13,058** bilingual example sentences, 100% collocation/mnemonic/exam-note enrichment, and 280 confusable-word comparison sets.
- **Kaoyan Tier-1 study workflow (vv-12)**:
  - **Exam-register contexts + post-session micro-reading**: **1,030** polysemy (`熟词僻义`) alerts and 144 curated high-frequency exam-context entries; after every session, automatically weaves just-studied words into a ~150-word academic micro-reading passage with clickable inline glosses, bilingual toggle, TTS audio, and 2 context self-checks.
  - **Targeted stubborn drills + anti-avalanche personal FSRS-6**: auto-curated drills for repeatedly missed words, 280 confusable pairs, and polysemy traps; daily review cap & one-click overdue smoothing without mutating FSRS stability/difficulty history, plus local 21-weight FSRS-6 personal parameter calibration from historical review logs.
  - **Custom wordbook + zero-login sync + iOS wrapper**: single/batch import of exam reading vocabulary (auto-matching the 6,529-word catalog and creating custom FSRS cards for out-of-catalog words/phrases); zero-login cross-device sync via **Sync Code (`VVSYNC1:`)**, **GitHub Secret Gist**, or **WebDAV**; persistent storage prompt, recurring `.ics` Apple Calendar reminders, and turnkey [Capacitor iOS packaging guide](docs/IOS_CAPACITOR_GUIDE.md).
- **Android App (TWA)**: `public/resources/VisualVocab-1.1.0.apk` (`com.njl.visualvocab`, `versionCode 2`, `versionName 1.1.0`, SHA-256 `2803035861a6d2175e788b409925a4c5d3304d7f5abcc50b6d54cc005d7091d6`), paired with `https://njl719.github.io/.well-known/assetlinks.json` for fullscreen Digital Asset Links verification and seamless upgrade from `1.0.0`.
- **Local-first storage**: learning progress is stored locally in browser storage and IndexedDB, with zero-login cross-device merge (Sync Code / GitHub Gist / WebDAV) and JSON backup export/import.

## Core features

- Daily new words and due reviews scheduled with `ts-fsrs` (FSRS-6), including anti-avalanche review caps, one-click backlog smoothing, and personal FSRS-6 parameter calibration.
- Active-recall exercises: meaning selection, illustrated cloze, image-only recall, listening recognition, and optional spelling (with default no-spelling fast mode and library mute mode).
- Polysemy (`熟词僻义`) badges, exam-register sentences, and post-session ~150-word academic micro-reading passages with interactive highlights and context checks.
- Targeted drills (stubborn mistakes, confusable pairs, polysemy) and a custom wordbook with batch paste import directly into FSRS and Atlas.
- UK and US pronunciation, example audio, word families, collocations, synonyms, and antonyms; honest first-attempt accuracy scoring.
- Zero-login cross-device sync (Sync Code / GitHub Secret Gist / WebDAV), JSON backup, offline Service Worker PWA, iPhone `.ics` reminders, [Capacitor iOS guide](docs/IOS_CAPACITOR_GUIDE.md), and Android TWA packaging.
- Image-quality feedback and local QA audit workflow; pending, held, or unmatched images are never promoted as approved learning assets.

## Datasets and licenses

### Open Word Atlas dataset

This repository includes the upstream open Word Atlas dataset: 7,298 entries, 14,596 examples, 7,298 illustrations, and UK/US/example audio assets. Run `npm run check:atlas` to verify actual file coverage and reference integrity.

- Application code: [MIT](LICENSE).
- Open vocabulary content, illustrations, and recordings: [CC BY 4.0](CONTENT_LICENSE.md) to the extent of rights granted; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for individual third-party assets.
- Upstream foundation: [`designfuchen/word-atlas`](https://github.com/designfuchen/word-atlas). Upstream attribution and license notices are retained; this project is not endorsed by the upstream maintainer.

### Author-curated 6,529-word catalog & static public site

The author-curated 6,529-word study catalog, visual curation pipeline, and supplemental audio live in local `.local/` (excluded from the `main` source branch alongside `public/redbook/`, `appdeploy.auth-login.json`, and signing keys via `.gitignore`) and are compiled via `npm run build:public-site` into the standalone `gh-pages` branch for public static hosting.

## Stack

React 19 · TypeScript · Vite 6 · Node.js · `ts-fsrs` · IndexedDB · AppDeploy Auth/API · Python audit tooling.

## Development and checks

Requires Node.js 20+ (verified on Node.js 22) and npm.

```bash
npm ci
npm test
npm run build
npm run check:atlas
```

Local Redbook development preview requires the authorized private data file at `.local/redbook-2027/app-catalog-6529.json`, which is intentionally not committed. Without private local data, a clean clone can install dependencies, run unit tests, build the frontend, and validate the open Atlas dataset, but cannot boot the full Redbook path independently.

The following checks rely on local private sample/review assets and are not clean-clone checks:

```bash
npm run dev
npm run check:redbook-schema
python -m unittest discover -s tests -v
```

See [deployment notes](docs/deployment.md) and [project overview](docs/PROJECT_OVERVIEW.md).

## Repository map

| Path | Contents |
| --- | --- |
| `src/` | React application, learning state, catalog loading, cloud sync, and UI |
| `public/atlas/` | Open Word Atlas web dataset and media |
| `data/` | Open dataset exports and Redbook schema templates |
| `scripts/` | Data builders, validators, visual curation, card rendering, and QA tools |
| `tests/` | TypeScript and Python automated tests |
| `docs/` | Data format, learning model, pipeline, rights audit, assets, and deployment docs |
| `docs/handoffs/` | Historical handoffs, latest verified status, and activity log |
| `.local/` | Local private data and intermediate build artifacts; excluded from Git |

## Project entry points

- [START_HERE.md](START_HERE.md) — fast project context recovery and common commands.
- [docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md) — architecture, data flow, and boundaries.
- [docs/handoffs/HANDOFF_LATEST.md](docs/handoffs/HANDOFF_LATEST.md) — latest verified handoff.
- [docs/handoffs/ACTIVITY_LOG.md](docs/handoffs/ACTIVITY_LOG.md) — local operation log.
- [docs/WORDLIST_AUDIT.md](docs/WORDLIST_AUDIT.md) — Redbook source, field, and rights audit.

---

Built on the open-source foundation of Word Atlas. Thanks to the upstream author and all content contributors; attribution and third-party license details are preserved in the repository notices.
