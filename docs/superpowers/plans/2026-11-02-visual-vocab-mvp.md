# Visual Vocab 100 词样板 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 Word Atlas 代码底座上建立可审计的 2027 红宝书词库导入与 100 词视觉记忆样板，并在样板验收后支持全量导入。

**Architecture:** 保留 React/TypeScript/Vite/FSRS 学习核心；红宝书原始资料和本地媒体留在被 Git 忽略的 `.local/redbook-2027/`，可公开的 schema、校验器、说明文档留在仓库。先验证词表来源与字段，再生成图片和学习内容，最后接入学习界面。

**Tech Stack:** React 19、TypeScript、Vite 6、ts-fsrs 5、Python 3.10 标准库、Node.js 22。

**Spec:** `docs/superpowers/specs/2026-11-02-visual-vocab-design.md`

## Global Constraints

- 根目录固定为 `C:\Users\南金林\Desktop\Visual Vocab`。
- 当前工作分支为 `visual-vocab`，上游远端名为 `upstream`；不得向 `designfuchen/word-atlas` 推送。
- 先核验 2027 红宝书词表；100 词样板未通过来源核验前，不生成正式词图、不导入全量词表。
- 不复制第三方 Anki 卡包的释义、例句、媒体或其他未明确授权内容。
- Word Atlas 代码按 MIT 保留版权声明；其词库/插画/录音按 CC BY 4.0 单独署名。
- 原书资料、个人词表、私有媒体只存放在 `.local/redbook-2027/`，不进入公开 Git 变更。
- 不改变 FSRS 的首次作答计分语义；重试不重复计分。

## Review Focus

1. 空词库、损坏 JSON 或缺字段输入应给出可定位错误，不能让应用启动时崩溃。
2. 大小写不同、Unicode 组合形式不同或连字符差异的词头不能被静默重复导入。
3. 词组、派生词、多词性同形词不能被过度去重；原书顺序必须唯一且稳定。
4. 只有来源已核验的 100 词才能进入样板；图片文件缺失不能被标记为已完成。
5. 更换数据集、刷新页面或恢复备份时，不得把旧词库的 FSRS 记录错误映射到新词库。

---

### Task 1: 上游底座与许可隔离

**Files:**
- Modify: `README.md`
- Create: `THIRD_PARTY_NOTICES.md`
- Create: `docs/WORDLIST_AUDIT.md`
- Create: `docs/handoffs/2026-11-02-01-project-bootstrap.md`

**Interfaces:**
- 保留上游 `LICENSE`、`CONTENT_LICENSE.md` 和当前上游提交 SHA。
- 文档明确哪些文件是上游原件、哪些是本项目新增内容。

- [x] 完成浅层稀疏克隆，保留 `upstream` 远端并创建 `visual-vocab` 本地分支。
- [x] 写入许可边界、当前来源审计和首轮交接记录。
- [x] 核对 Git 状态，确认没有把原始上游文件误删或覆盖。

### Task 2: 词库 Schema 与来源模板

**Files:**
- Create: `data/redbook-2027/schema.json`
- Create: `data/redbook-2027/wordlist-template.csv`
- Create: `data/redbook-2027/source-manifest-template.csv`
- Create: `data/redbook-2027/README.md`

**Interfaces:**
- 规范词条字段：`id`、`headword`、`lemma`、`pos`、`section`、`unit`、`book_order`、`book_page`、`core_meaning_zh`、`source`、`verification_status`。
- `section` 仅允许 `必考词`、`基础词`、`超纲词`。
- `verification_status` 仅允许 `unverified`、`verified`、`review_needed`、`rejected`。
- `sample_group` 仅允许 `concrete_noun`、`action_verb`、`attribute`、`abstract`、`confusable_or_polysemy`。

- [x] 写 schema 与 CSV 模板。
- [x] 用 JSON Schema 校验一个合法词条样例和一个缺字段样例。
- [x] 确认原书长释义、例句和媒体不会被误放入公开模板。

### Task 3: 词库校验器（TDD）

**Files:**
- Create: `tests/test_validate_redbook.py`
- Create: `scripts/validate_redbook.py`

**Interfaces:**
- `validate_entries(entries: list[dict], *, require_verified: bool = False, expected_count: int | None = None) -> list[str]`
- `load_entries(path: pathlib.Path) -> list[dict]`
- CLI: `python scripts/validate_redbook.py --input PATH [--require-verified] [--expected-count N]`

- [x] 先写测试：合法词条通过、重复 ID/词头/顺序号失败、非法分组失败、缺来源失败、未核验条目在严格模式失败、数量不符失败。
- [x] 运行测试并确认按预期失败。
- [x] 实现最小校验器。
- [x] 重跑单测，确认通过；再运行完整 Python 测试集。

### Task 4: 100 词样板导入与分层选择（等待来源）

**Files:**
- Create: `.local/redbook-2027/source-manifest.json`
- Create: `.local/redbook-2027/words.master.json`
- Create: `.local/redbook-2027/words.sample-100.json`
- Create: `scripts/select_redbook_sample.py`
- Test: `tests/test_select_redbook_sample.py`

**Interfaces:**
- `select_sample(entries: list[dict], *, per_group: int = 20, seed: int = 2027) -> list[dict]`
- 只接受 `verification_status == "verified"` 的条目；默认每类 20 条；结果保留 `book_order`。
- 如果某类不足 20 条，明确失败并报告缺口，不用其他类别静默补齐。

- [ ] 获得用户提供或明确授权的 2027 红宝书词表。
- [ ] 建立来源快照、SHA-256 和原书位置映射。
- [ ] 去重、规范化词形并标注词性/分组/单元/顺序。
- [ ] 选出 100 条并进行人工抽查；没有通过来源核验的词不得进入样板。

### Task 5: 红宝书数据接入现有 Atlas

**Files:**
- Modify: `src/atlas/data.ts`
- Modify: `src/atlas/types.ts`
- Modify: `src/store/store.ts` only if dataset identity requires it
- Test: `src/atlas/data.test.ts`

**Interfaces:**
- `loadPrivateAtlas(open: Atlas | null)` 继续支持当前私有目录，并将 `section`、`unit`、`bookOrder`、`bookPage`、`sampleGroup` 暴露给 UI。
- 数据集 ID 固定为 `redbook-2027-sample`，避免与 Word Atlas 的 IELTS 进度混用。

- [ ] 写测试覆盖缺失媒体、重复 ID、空义项和分组字段。
- [ ] 先验证失败，再扩展私有词条类型和映射。
- [ ] 确认切换数据集不会复用另一数据集的卡片进度。

### Task 6: 红宝书界面与看图回忆

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/pages/Today.tsx`
- Modify: `src/pages/Atlas.tsx`
- Modify: `src/pages/Learn.tsx`
- Modify: `src/ui/EntryView.tsx`
- Modify: `src/styles/app.css`
- Tests: 对新增会话与词卡行为补充单测。

**Interfaces:**
- 页面文案改为考研英语/红宝书，不再出现 IELTS/雅思学习路线文案。
- 新增看图回忆题型：显示图片和可选的简短义项提示，要求回忆英文词；首次作答按 FSRS 评分。
- 保留选义、听音、拼写和复习记录；最终检索阶段必须有不显示图片的题目。

- [ ] 对新题型先写会话生成和计分测试。
- [ ] 运行测试确认失败后实现。
- [ ] 逐页清理 IELTS 专属标签、主题和示例文案。
- [ ] 检查 375px、平板和桌面布局。

### Task 7: 100 张图片、音频和内容审核

**Files:**
- Create: `.local/redbook-2027/media/images/`
- Create: `.local/redbook-2027/media/audio/`
- Create: `.local/redbook-2027/media-manifest.json`
- Create: `docs/handoffs/YYYY-MM-DD-02-sample-content.md`

**Interfaces:**
- 每张图绑定一个词条 ID、目标义项、生成提示词、文件 hash、审核状态和许可来源。
- 复用 Word Atlas 素材时必须绑定原始素材 ID、CC BY 4.0 署名和修改说明。

- [ ] 仅对已经核验的 100 个词制作/匹配图片。
- [ ] 逐张人工审核图像语义；不合格图退回重做。
- [ ] 完成发音和原创例句，缺失项显式标记。
- [ ] 运行媒体引用校验。

### Task 8: 端到端验收与阶段交接

**Files:**
- Create: `docs/handoffs/YYYY-MM-DD-03-100-word-mvp.md`
- Modify: `README.md`

- [ ] 运行 `npm.cmd test`、`npm.cmd run build` 和词库/媒体校验。
- [ ] 手动验收首次学习、看图回忆、答错重试、FSRS 复习、刷新恢复和备份恢复。
- [ ] 检查 Git diff、许可文件和本地私有数据边界。
- [ ] 写交接报告：已完成、证据、未完成、风险、下一位执行者的明确起点。
