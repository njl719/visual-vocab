# Handoff 07: 单词字体统一与初见「认识 / 记错了」自评

- Date: 2026-11-03
- Project root: `C:\Users\南金林\Desktop\Visual Vocab`
- Device: `LAPTOP-SD9M89R4`
- RDC account: `3472118136@qq.com`
- Branch: `visual-vocab`
- Base application commit: `19a9bd889d2f642fef1d8d0eef85a3f35e1a66ff`
- Previous handoff: `2026-11-03-06-pwa.md`

## User request

1. Read the current project before changing it.
2. Make English headword typography closer to the clean, bold, modern word typography in the 「不背单词」 app.
3. During first exposure to a word, offer two explicit self-assessment actions: 「认识」 and 「记错了」.
4. Preserve the existing app architecture and write a detailed handoff file for the next session.

## Repository state before this stage

- Device reconnected successfully under the requested 3472 account.
- Project and six existing handoff reports were read before implementation.
- The project already contained picture recall, UK/US audio mapping, examples, and PWA work from prior sessions.
- Git working tree was already dirty before this stage. Existing user/project changes were preserved; no reset, clean, commit, or push was performed.

## Design decisions

### Typography

- Added the CSS token `--word-font` using a cross-platform system sans-serif stack:
  `Avenir Next`, `SF Pro Display`, system UI, `Segoe UI`, `Roboto`, `Helvetica Neue`, `Arial`.
- Applied it to the actual vocabulary headword surfaces: entry/quiz headword, word-of-the-day, palette results, atlas tiles and rows, feedback, session summary, and word typing practice.
- Kept Fraunces for editorial/display headings and example prose. This separates vocabulary recognition from decorative editorial typography.
- No proprietary font file or visual asset from the referenced app was copied; the implementation follows its clean sans-serif direction with native platform fonts and no new font dependency.

### First-exposure self-assessment

- Replaced the single 「认识了」 action with two equal-weight buttons: green 「认识」 and terracotta 「记错了」.
- Added keyboard shortcuts: `1` = 认识, `2` = 记错了; Enter/Space continue with 认识.
- Self-assessment is recorded in `ActiveSession.selfRated` as `known | forgot`, survives reload while the session is active, and appears in the session summary.
- When the last intro in a group is rated, the existing quiz block for that group is stably reordered so `forgot` words are tested first. `known` words retain their relative quiz order.
- Important learning-model decision: this is a subjective first-exposure self-report, not an objective retrieval result. It does **not** directly mutate FSRS cards, the mistake list, or objective quiz accuracy. The subsequent quiz (meaning/listen/picture/recall/spell) remains the source of FSRS grading. This avoids double-grading one word before its actual recall test.
- `sanitizeProgress` whitelists only `known` and `forgot`, removes malformed self-rating payloads, and remains compatible with old sessions that have no `selfRated` field.

## Files changed in this stage

- `src/styles/app.css`
  - Added `--word-font`.
  - Unified typography on headword surfaces and refined weight/letter spacing.
  - Added two-column intro rating layout and session self-rating summary styling.
- `src/pages/Learn.tsx`
  - Added the two intro actions, keyboard shortcuts, and summary counts.
- `src/store/store.ts`
  - Added `IntroRating` and optional `ActiveSession.selfRated`.
  - Sanitizes persisted self-rating values while preserving legacy sessions.
- `src/store/session.ts`
  - Added pure `setIntroRating` and guarded `rateIntro`.
- `src/store/session.test.ts`
  - Added tests for known/forgot values, separation from FSRS grades, preserving other word ratings, and forgotten-first quiz ordering.
- `src/store/store.test.ts`
  - Added valid/invalid/legacy persistence sanitization tests.
- `scripts/verify-intro-rating.mjs`
  - Added reproducible Microsoft Edge browser test for desktop and mobile viewports.
- `package.json`
  - Added `test:ui:intro`.
- `docs/learning-model.md`
  - Documented the self-assessment semantics and separation from FSRS.
- `README.md`
  - Updated current feature status and verification command.
- This handoff file.

## Verification evidence

All commands were run after the final code changes in this stage.

| Check | Result |
|---|---|
| `npm test` | PASS, 27/27 |
| `npm run build` | PASS, TypeScript + Vite production build |
| `npm run test:ui:intro` | PASS, 1280×900 and 390×844 |
| Python tests: `python -m unittest discover -s tests -p "test_*.py" -v` | PASS, 25/25 |
| `npm run check:redbook-schema` | PASS, all 100 sample entries |
| Preview HTTP smoke test | PASS, `/` and `/local/catalog.json` return 200; private catalog reports 100 words |
| `git diff --check` | PASS, no whitespace errors (only expected CRLF normalization warnings) |
| Final combined command | `ALL_FINAL_CHECKS_PASSED`, exit code 0 |

Browser test assertions:
- English headword resolves to the new sans-serif font stack.
- Both buttons are visible and do not overlap or overflow at desktop and mobile viewport widths.
- Clicking both buttons persists `known` and `forgot` to the active session.
- The `forgot` word becomes the first quiz item in its group.
- Self-assessment does not create FSRS cards or mutate objective quiz grades.
- No browser page errors were observed.

## Known limitations and risks

1. The font stack uses platform-native fonts rather than one bundled font file. The exact rendered face can differ between iOS, Android, Windows, and macOS; this is intentional to avoid proprietary font redistribution and extra dependencies.
2. Self-assessment is session-scoped. It is visible in the session summary and persists while the session is active, but it is not a permanent per-word history after the session is cleared. A `forgot` rating prioritizes the next quiz in its group; it does not add a word to the objective mistake list or schedule an FSRS review by itself.
3. Browser coverage used Edge at 1280×900 and 390×844. Physical iOS/Android devices have not been tested in this stage.
4. The browser test script requires Microsoft Edge and a production preview at `http://127.0.0.1:5201`.
5. The 100-word illustrations remain first-generation pictogram plates; this stage changed typography and interaction, not image-art quality.
6. The repository contains substantial pre-existing uncommitted changes from handoffs 01–06. Do not commit or push the whole working tree without reviewing the accumulated diff and confirming the intended release boundary.

## Reproduction

Start a production preview:

```powershell
npm run build
npm run preview -- --host 127.0.0.1 --port 5201
```

In a second terminal:

```powershell
npm test
npm run test:ui:intro
python -m unittest discover -s tests -p "test_*.py" -v
npm run check:redbook-schema
```

## Next steps

1. Open `http://127.0.0.1:5201/` on the target computer and visually inspect the typography and intro buttons with the user's own eyes.
2. Let the user try several words on desktop and mobile; collect concrete feedback on the typeface weight, size, and button wording.
3. Only if requested, design a separate persistent self-assessment history or a policy that routes 「记错了」 words into an additional review queue. Do not silently conflate self-report with FSRS grading.
4. Continue with the next highest-value project gap: richer semantic scene illustrations and quality review of the 100-word sample, rather than expanding all 6,529 words prematurely.

---
