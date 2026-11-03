# Handoff 07: 并行工作流对账与健康检查

- Date: 2026-11-03
- Project root: C:\Users\南金林\Desktop\Visual Vocab
- Branch: visual-vocab（全部改动仍未提交）
- 前序交接：01–06（本会话）；本交接首次盘点**另一并行会话**在同一工作区的改动

## 发生了什么

本会话（handoff 01–06：底座接入、100 词样板、音频/例句、看图回忆题型、PWA）推进期间，**另一个并行会话在同一工作区叠加了两条工作流**，且都构建在本会话的改动之上、无破坏性冲突：

### 工作流 A（并行会话）：学习闭环增强

| 内容 | 文件 | 说明 |
| --- | --- | --- |
| 初见自评 | `src/store/store.ts`、`src/store/session.ts`、`src/pages/Learn.tsx` | 初见卡改为「认识 / 记错了」双按钮（快捷键 1/2）；自评存 `session.selfRated`，与 FSRS 分离；组内出题时「记错了」的词排前（`prioritizeForgottenQuizBlock`） |
| 图片质量反馈 | `src/store/store.ts`、`src/pages/Learn.tsx` | 看图补句/看图回忆的反馈页可标记「清楚易记 / 不够直观 / 容易误解」（`progress.imageFeedback`），随备份导出 |
| 测试 | `src/store/store.test.ts`、`scripts/verify-intro-rating.mjs`（`npm run test:ui:intro`） | 新增单测 + Playwright 双视口 UI 验证 |
| 文档 | `docs/learning-model.md` | 自评与图片反馈说明已由该会话写好 |

### 工作流 B（并行会话）：全量视觉扩充（图片 v2 落地方案变更）

- 方案从"AI 图像模型批量生成"改为**程序化 SVG 场景图 + 分批人工语义 QA**，见新文档 `docs/visual-expansion-plan.md`。
- 新管线脚本：`extract_visual_lexicon.py`、`prepare_visual_batch.py`、`render_visual_expansion_batch.py`、`scene_illustrations.py`、`create_scene_manifest.py`、`build_visual_expansion_index.py`、`preview_*.mjs`；`package.json` 新增对应 npm scripts。
- **进度：Batch 001–013（书内顺序 1–1300）已生成 1,300/6,529 张 SVG（19.91%）**，全部 `pending_human_qa`、不进默认学习 UI；产物在 `.local/visual-expansion/`（Git 忽略区）。
- 新增 Python 测试：`test_scene_illustrations.py`、`test_visual_cue_integrity.py`、`test_visual_expansion_assets.py`、`test_visual_expansion_batch.py`、`test_visual_expansion_index.py`、`test_visual_lexicon.py`、`test_redbook_apkg.py`。

### 归属备注（避免误判）

- `vite.config.ts`、`public/sw.js`、`public/manifest.webmanifest`、`public/favicon.svg`、`public/icon-*.png`、`src/App.tsx`、`index.html` 的 git diff 是**相对上游 HEAD** 的——内容为本会话 handoff 03/06 的改动，不是并行会话的。
- 本会话的 recall 题型（`QuizKind`、`quizKind`、`gradeFor`、`RecallPrompt`、`KIND_LABEL`）被并行会话完整保留并在其上叠加。

## 健康检查（本轮实测，全部通过）

| 检查 | 结果 |
| --- | --- |
| `npx tsc -b` | 0 错误 |
| `npm test` | **34/34**（含本会话新增的 3 个 confusable 测试 + 并行会话的 store 测试） |
| `python -m unittest discover -s tests -p "test_*.py"` | **62/62** |
| `npm run build` | 通过（JS 388 KB / gzip 125 KB） |
| `npm run test:ui:intro` | PASS ×2（1280×900 与 390×844：自评持久化、记错词优先、无 FSRS 变动、按钮在视口内） |

## 本轮决策

1. **保留** `src/lib/confusables.ts` + `src/lib/confusables.test.ts`（本会话准备中的易混词对数据与测试：object↔subject、conduct↔contract、address↔account、content↔context、maintain↔reserve 共 5 对）。两文件自包含、已过测试，不依赖其他改动。
2. **暂缓**易混词干扰项注入的代码改动（原计划改 `session.ts` 的 `distractors()` 与 `Learn.tsx` 反馈提示）。原因：`session.ts` / `Learn.tsx` 已是两个工作流的交汇热区，本轮编辑曾与并行会话的写入发生状态冲突（编辑失败、文件重读后确认无损）；在其下一批次（Batch 014/015，纯 `.local/` 内容工作）进行期间，避免再次竞争。整合配方见下节，任一会话可随时落地。
3. `docs/learning-model.md`、`docs/feasibility-and-roadmap.md` 已被并行会话同步更新（批次 001–013、新路线图），本会话不再重复编辑。

## 待办：易混词干扰项注入（整合配方）

1. `src/store/session.ts` 顶部：`import { confusablePartner } from "../lib/confusables";`
2. `distractors()` 内：收集 picks 前插入——
   ```ts
   const partnerWord = kind === "meaning" || kind === "picture" ? confusablePartner(ref.word) : null;
   const partner = partnerWord ? pool.find((w) => normalize(w.word) === partnerWord) : undefined;
   ```
   并把原去重收纳逻辑改为 `push(w)` 帮助函数（`seen` 按 meaning→zh / 其他→normalize(word)），先 `push(partner)` 再用 scored 列表补满 3 个。
3. `src/pages/Learn.tsx` 的 `Feedback`：可选增强——答错且 `pending.value` 是配对词 id 时显示「易混：<配对词> <释义>」。
4. 回归：`npm test`、`npm run build`；手工验证选义题中 object 的选项包含 subject 的释义。

## 风险与建议（重要度排序）

1. **先 commit 再继续**：两个工作流、约 750 行改动 + 30 余个新文件全部悬在未提交状态，任何一次误操作（reset/clean）都会造成不可逆损失。建议按工作流分批 commit（可分：样板接入 / 音频例句 / recall+PWA / 自评+图片反馈 / 扩充管线脚本），提交前跑一遍上文健康检查。
2. **双会话协调**：`src/store/session.ts`、`src/pages/Learn.tsx` 为交汇热文件，两个会话同时改前先看 `git diff` 并以对方最新版本为基线。
3. 并行会话路线图指出的人工语义 QA（1,300 张）仍是图片 v2 的最大未决项；结构校验通过不等于语义正确。

## Next steps

1. 用户决定 commit 时机与拆分方式（或授权执行者执行）。
2. 落地「易混词干扰项注入」（配方见上）或交由并行会话在 Batch 014 期间顺带完成。
3. 按 `docs/visual-expansion-plan.md` 继续 Batch 014 设计渲染与人工语义 QA。
