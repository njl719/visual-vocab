# Third-party notices and license boundaries

## 1. Word Atlas

- Upstream: https://github.com/designfuchen/word-atlas
- Imported base commit: 19a9bd889d2f642fef1d8d0eef85a3f35e1a66ff
- Code and UI design: MIT License. Preserve the upstream copyright and permission notice in LICENSE.
- Dataset, illustrations and recordings: upstream CONTENT_LICENSE.md declares CC BY 4.0, with the explicit limitation "to the extent of the rights the maintainers can grant".
- Required attribution for reused CC BY 4.0 materials: Word Atlas contributors, link to https://creativecommons.org/licenses/by/4.0/, and identify modifications.
- Dependencies and fonts retain their own licenses; the upstream documentation identifies Fraunces as SIL Open Font License 1.1.

The upstream content was AI-generated and not proofread entry by entry according to its own notice. Reuse therefore does not imply that its meanings, examples, illustrations or recordings are factually correct. Redbook entries must still be checked independently.

## 2. CHNragdoll/anki-pipeline

- Repository: https://github.com/CHNragdoll/anki-pipeline
- Its repository LICENSE grants MIT rights to the repository software.
- The inspected Redbook release documentation points to APKG files and verification reports, but the inspected repository LICENSE does not grant a separate license for the underlying book-derived vocabulary arrangement, definitions, examples or media.
- Visual Vocab's private local build does use user-supplied Redbook source material to assemble a private catalogue; this does not imply that the inspected repository grants rights to that content.
- No APKG archive or complete source-derived catalogue is committed to this Git repository. Keep source-derived fields, examples, audio, images and private generated assets outside Git unless separate written redistribution rights are obtained.
- Public release metadata may be used as a lead for audit questions, not as proof that the book content is openly licensed.

## 3. 2027 Redbook bibliographic lead

A retail listing for the 2027 Redbook vocabulary title reports ISBN 9787560422862, publisher 西北大学出版社, publication date 2025-08, and author 考研英语命题研究组:
https://product.dangdang.com/11173865568.html

This listing is recorded as bibliographic metadata only. It is not a digital copy of the book, a page-level vocabulary source, or a license to reproduce the book's contents.

## 4. Project-authored material

Definitions, explanatory notes, example sentences, visual concepts and newly generated illustrations created specifically for Visual Vocab must have their own provenance. Record whether each item is original, user-supplied, derived from a restricted source, or openly licensed. Do not label AI-generated content as dictionary-verified or book-authored.

## 5. Distribution rule

Do not commit purchased scans, PDFs, APKG files, book-derived full word lists, private notes, generated media intended only for private use, or learner progress. Keep these materials under `.local/redbook-2027/`, which is ignored by Git. Public releases may include only content whose source and redistribution rights have been checked and recorded.
