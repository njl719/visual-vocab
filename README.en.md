# Visual Vocab · 词光

**See it. Hear it. Recall it. Review it when it matters.**

A visual vocabulary learning app built around illustrated word cards, active recall, pronunciation and FSRS spaced repetition.

[Live app](https://app-khmhom.v2.appdeploy.ai/) · [Android APK](public/resources/VisualVocab-1.0.0.apk) · [简体中文](README.md) · [Project overview](docs/PROJECT_OVERVIEW.md)

> The GitHub repository [`njl719/visual-vocab`](https://github.com/njl719/visual-vocab) has been created as a private repository. It contains application source, the open Word Atlas dataset, tooling and project documentation. It does **not** contain the private Redbook APKG, the derived 6,529-word catalogue, source-derived examples/audio, private generated assets or personal learning records.

## Current release

- Hosted app: <https://app-khmhom.v2.appdeploy.ai/>.
- AppDeploy snapshot recorded as `v10 / 1794311245129`.
- Guests receive a 100-word sample. An authenticated account must pass the existing membership-capacity check before the protected API returns the complete 6,529-word catalogue in 27 chunks of up to 250 words.
- A user-provided screenshot on 2026-11-10 confirmed the signed-in home screen displayed 6,529 words. End-to-end cross-device sync and physical Android installation are still awaiting verification.
- Android package: `com.njl.visualvocab`, version `1.0.0`. The signed APK passed signature, alignment, download round-trip and SHA-256 checks; installation on a physical device has not been verified.
- Redbook/APKG-derived content has no documented written redistribution permission. Do not upload that corpus to GitHub, expose it through public static hosting, or expand account distribution.

## Learning features

- Daily new words and due reviews scheduled with `ts-fsrs` (FSRS-6).
- Active-recall exercises: meaning selection, illustrated cloze, image-only recall, listening recognition and spelling.
- UK and US pronunciation, example audio, collocations, word families, synonyms and antonyms.
- First-attempt accuracy; follow-up practice does not inflate the score.
- Local-first progress with JSON export/import; optional authenticated cloud sync.
- Responsive PWA, offline shell caching and an Android Trusted Web Activity wrapper.
- Image-quality feedback and a local QA workflow. Pending, held or unmatched images are not treated as approved learning assets.

## Included open dataset and licenses

This repository retains the open Word Atlas dataset: 7,298 entries, 14,596 examples, 7,298 illustrations and UK/US/example audio assets. Run `npm run check:atlas` to validate the actual dataset and media references.

- Application code: [MIT](LICENSE).
- Open vocabulary content, illustrations and recordings: [CC BY 4.0](CONTENT_LICENSE.md), to the extent of rights the maintainers can grant. Check [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for individual third-party assets.
- Upstream foundation: [`designfuchen/word-atlas`](https://github.com/designfuchen/word-atlas). Upstream attribution and license notices are retained; this project is not endorsed by the upstream maintainer.

The private Redbook APKG and all source-derived catalogue fields, examples, audio, generated scenes and review assets remain outside Git. The MIT code license does not grant redistribution rights to book content or third-party Anki packages.

## Stack

React 19 · TypeScript · Vite 6 · Node.js · `ts-fsrs` · IndexedDB · AppDeploy Auth/API · Python audit tooling.

## Development and checks

Requires Node.js 20+ and npm (the project is currently verified with Node.js 22).

```bash
npm ci
npm test
npm run build
npm run check:atlas
```

The local Redbook development path requires an authorized private file at `.local/redbook-2027/app-catalog-6529.json`. It is intentionally not committed. Without the private local data, a clean clone can install dependencies, run the frontend unit tests, build the frontend and validate the open Atlas dataset, but cannot boot the complete Redbook learning path independently.

The following checks rely on local private sample/review assets and are not clean-clone checks:

```bash
npm run dev
npm run check:redbook-schema
python -m unittest discover -s tests -v
```

See [deployment notes](docs/deployment.md), [project overview](docs/PROJECT_OVERVIEW.md), and [START_HERE.md](START_HERE.md).

## Repository map

- `src/` — React application, learning state, catalogue loading, cloud sync and UI.
- `public/atlas/` — open Word Atlas web dataset and media.
- `data/` — open dataset exports and Redbook schema templates.
- `scripts/` — data builders, validators, visual expansion and QA utilities.
- `tests/` — TypeScript and Python tests.
- `docs/` — data format, learning model, pipeline, rights audit and deployment.
- `docs/handoffs/` — historical handoffs, latest verified status and activity log.
- `.local/` — local private data and intermediate assets; excluded from Git.

## Project continuity

- [Latest handoff](docs/handoffs/HANDOFF_LATEST.md)
- [Activity log](docs/handoffs/ACTIVITY_LOG.md)
- [Redbook source and rights audit](docs/WORDLIST_AUDIT.md)

Thanks to the Word Atlas upstream author and all content contributors. Attribution and third-party license details are preserved in the repository notices.