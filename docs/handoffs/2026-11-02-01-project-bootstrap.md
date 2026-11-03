# Handoff 01: project bootstrap

- Date: 2026-11-02
- Device: LAPTOP-SD9M89R4
- Project root: C:\Users\南金林\Desktop\Visual Vocab
- Local branch: visual-vocab
- Base commit: 19a9bd889d2f642fef1d8d0eef85a3f35e1a66ff
- Remote: upstream -> https://github.com/designfuchen/word-atlas.git

## Completed

1. Cloned Word Atlas into the requested Visual Vocab folder using a sparse checkout. The initial checkout was approximately 6.81 MB rather than downloading the entire upstream media corpus.
2. Preserved the upstream LICENSE and CONTENT_LICENSE.md files.
3. Replaced the upstream IELTS-facing README with a Visual Vocab project README. The original README remains recoverable from the imported Git history.
4. Audited the upstream license boundary and recorded it in THIRD_PARTY_NOTICES.md.
5. Created docs/WORDLIST_AUDIT.md with bibliographic evidence, candidate-source review and local source-search scope.
6. Confirmed .gitignore already excludes .local/, node_modules/, dist/ and environment files.

## Environment and baseline

- Node.js: 22.23.4
- Python: 3.10.11
- Git is available.
- node_modules was absent at first inspection.
- Baseline npm test could not start because the tsx package was not installed.
- Baseline npm run build could not start because tsc was not installed.
- npm ci was started during the next phase; see the later handoff for its final result.

## Source and rights findings

- Word Atlas code/UI: MIT.
- Word Atlas dataset, illustrations and recordings: upstream CONTENT_LICENSE.md declares CC BY 4.0 within the rights the maintainers can grant; attribution is required.
- The upstream dataset notice says generated content was not proofread entry by entry.
- A 2027 Redbook retail listing reports ISBN 9787560422862, 西北大学出版社 and publication date 2025-08. This is metadata evidence only.
- CHNragdoll/anki-pipeline documents a public 2027 Redbook APKG release. Its repository MIT license does not itself establish a separate redistribution license for book-derived deck content. No APKG content was copied.

## Local source search

Checked Desktop, Downloads, Documents, E:\考研 and D:\ClaudeWorkspace\Projects for filenames matching Redbook / 红宝书 /考研英语词汇. No matching file was found. The device exposed C:, D: and E:; B:\.Local was not mounted.

This was a bounded filename search, not proof that no source exists elsewhere or under another filename.

## Current state

The app source and existing FSRS implementation remain unmodified. The next handoff records the new schema, validator and sample-selection gate. No remote push was performed.