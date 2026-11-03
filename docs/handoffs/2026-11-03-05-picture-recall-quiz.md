# Handoff 05: 「看图回忆」题型上线

- Date: 2026-11-03
- Project root: C:\Users\南金林\Desktop\Visual Vocab
- Branch: visual-vocab（改动未提交，与 handoff 01–04 的改动一起留在工作区）
- 前序交接：`2026-11-03-04-audio-and-examples.md`

## Completed

### 新题型 `recall`（看图，写出这个词）

核心体验补全：图片成为唯一线索，学习者凭图默写英文词，落实设计规范「图是记忆线索 + 主动回忆」与路线图 Phase 3 第一项。

改动文件：

- `src/store/store.ts`：`QuizKind` 联合类型增加 `"recall"`。
- `src/store/session.ts`：
  - `quizKind()` 调度——新词（无卡片或 s<2）：有图时 30% 看图补句 / 25% 看图回忆 / 其余选义与听音；稳定卡片：拼写 50% / 看图回忆 30%（有图时）；一般复习同样混入。无图词自动跳过 recall。
  - `buildSession()`：recall 与 spell 一样不出选项（`options: undefined`）。
  - `gradeFor()`：recall 按打字题阈值评分（>20s → Hard，<6s → Easy，用提示 → 至多 Hard）。
  - `answer()`：答错的 recall 在 4 步后插入一次「再见一面」重试，且换题型（有图→picture，无图→listen），重试不重复计分。
- `src/pages/Learn.tsx`：`KIND_LABEL` 增加「看图，写出这个词」；新增 `RecallPrompt`（只渲染图片，无词头/释义/例句）；复用 `SpellInput` 字母槽输入与逐字母提示；正确时的星星迸发定位到字母槽。
- `src/styles/app.css`：`.prompt-recall` 纯图居中布局（340px 图板为唯一线索）。

## Validation evidence

- `npx tsc -b` 通过；`npm test` 21/21；`npm run build` 通过。
- 浏览器实测（构造单步 recall 会话）：
  - 题面只有图片 + 字母槽，无词头/释义/例句泄漏（`wordVisible:false`、`meaningLeaked:false`）。
  - 输入 `artifact` 提交 → 「答对了」反馈 + 8/8 字母槽全绿 + FSRS 记分。
  - 输入错误拼写提交 → 「没关系，记住它」反馈 + `graded={audience:1}`（Again）+ 自动插入 picture 重试步（1→2 步）。
  - 完成重试步后 `graded` 不变——重试不重复计分，符合学习模型。
- 键盘说明：真实浏览器的 Enter 提交沿用上游 spell 表单（同一组件、同一提交链路，`form.requestSubmit()` 验证通过）；ZCode 内置浏览器的合成键盘事件不触发表单隐式提交，属测试环境限制，非应用缺陷。

## Incomplete / known issues

1. Phase 3 剩余：易混词对比题（10 组混淆对）未实现。
2. recall 的提示只有逐字母提示；设计规范中的「简短义项提示」按钮可作为后续打磨（显示释义即视为用过提示）。
3. 测试期间在本机浏览器 profile 写入的测试学习进度已清理（`word-atlas:v2:redbook-2027-sample-100` 重置为空，设置保留）。
4. 所有改动未提交；累计 handoff 01–05 的改动建议在用户验收样板后分批 commit。

## Rights and handling

本轮仅改代码与样式，无新内容资产；图片/音频授权边界与 handoff 03/04 相同。

## Next steps

1. 用户开始试用（图、音、句、五种题型均已上线）。
2. 反馈汇总后：图片 v2（Phase 2）或易混词对比题（Phase 3 剩余）。
