# Scene Display and Feedback Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Display scene illustrations without cropping and collect persistent, non-FSRS image-quality feedback during picture-based learning.

**Architecture:** Keep the existing 640×480 SVG pipeline and Illustration component. Use context-specific CSS to preserve 4:3 on large learning images while leaving square thumbnails unchanged; add a sanitized per-word feedback map to the existing local Progress store and expose it after picture/recall answers.

**Tech Stack:** React 19, TypeScript, CSS, Node test runner, Playwright + Microsoft Edge.

**Spec:** docs/superpowers/specs/2026-11-03-scene-display-and-feedback-design.md

## Global Constraints

- Redbook-derived content and word-specific scene design stay under .local/ and are never committed or pushed.
- Do not reset, clean, overwrite, or commit the existing dirty working tree.
- Image feedback is subjective content QA only and never changes FSRS or objective quiz grades.
- Existing square thumbnails remain square.
- No new runtime dependency or remote analytics.

## Review Focus

- Legacy v2 Progress without imageFeedback must hydrate as an empty map.
- Malformed feedback values must be discarded.
- Feedback changes must preserve cards, mistakes, and session grading.
- Image prompts must not reveal the answer through alt text.
- Desktop and mobile large-image surfaces must preserve the complete 4:3 artwork.

---

### Task 1: Persist and sanitize image-quality feedback

**Files:**
- Modify: `src/store/store.ts`
- Modify: `src/store/store.test.ts`

**Interfaces:**
- Produces `ImageFeedback = "clear" | "unclear" | "misleading"`.
- Produces `withImageFeedback(progress: Progress, id: string, rating: ImageFeedback): Progress`.

- [ ] Write tests for accepted values, malformed values, legacy data, and FSRS isolation.
- [ ] Run `npm.cmd test` and verify the new tests fail first.
- [ ] Implement the feedback type, sanitizer, default Progress field, and pure update helper.
- [ ] Run `npm.cmd test` and verify all frontend tests pass.

### Task 2: Render complete 4:3 learning illustrations

**Files:**
- Modify: `src/styles/app.css`
- Create: `scripts/verify-scene-display.mjs`
- Modify: `package.json`

**Interfaces:**
- Browser check command: `npm run test:ui:scenes`.

- [ ] Add a Playwright test that verifies the intro artwork ratio, image natural ratio, contain fit, square thumbnail preservation, and desktop/mobile bounds.
- [ ] Run the test before the CSS change and verify it fails on the existing square/crop behavior.
- [ ] Set 4:3 on `.entry-art .illo`, `.prompt-picture .illo`, and `.spell-art`; use `object-fit: contain` on these large surfaces only.
- [ ] Keep small thumbnails square and `object-fit: cover`.
- [ ] Run `npm run test:ui:scenes` at 1280×900 and 390×844.

### Task 3: Add in-context image feedback

**Files:**
- Modify: `src/pages/Learn.tsx`
- Modify: `src/styles/app.css`
- Modify: `scripts/verify-scene-display.mjs`

**Interfaces:**
- `Feedback` receives `showImageFeedback?: boolean`.
- Picture and recall steps set `showImageFeedback=true`.
- Feedback values are stored with `store.progress((p) => withImageFeedback(p, entry.id, rating))`.

- [ ] Extend browser tests to assert the feedback is visible only after picture/recall answers, selected state persists after reload, and values can be changed.
- [ ] Run the new assertions before implementation and verify failure.
- [ ] Add three accessible choices: 清楚易记 / 不够直观 / 容易误解.
- [ ] Add concise explanatory copy and a visible selected state.
- [ ] Give recall artwork a non-answer-revealing alt description.
- [ ] Run the browser test and all frontend tests.

### Task 4: Full verification and handoff

**Files:**
- Modify: `README.md`
- Modify: `docs/learning-model.md`
- Modify: `docs/feasibility-and-roadmap.md`
- Create: `docs/handoffs/2026-11-03-09-scene-display-and-feedback.md`

- [ ] Run frontend tests, Python tests, schema checks, scene checks, production build, and git diff --check.
- [ ] Inspect browser results and report exact viewport coverage.
- [ ] Update the roadmap with what is proven and what remains unproven.
- [ ] Write the detailed handoff with changed files, commands, results, limitations, and next steps.
- [ ] Do not commit or push without a separate explicit request.
