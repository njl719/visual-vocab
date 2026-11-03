# Handoff 11：500 词视觉扩充与私有批次流水线

- 日期：2026-11-03
- 项目目录：C:\Users\南金林\Desktop\Visual Vocab
- 设备：LAPTOP-SD9M89R4
- RDC 账户：3472118136@qq.com（3472）
- 分支：visual-vocab
- 基础提交：19a9bd889d2f642fef1d8d0eef85a3f35e1a66ff
- Git 工作区：原有脏工作区继续保留；本轮未 reset、clean、commit 或 push。

## 1. 本轮目标

继续推进 2027 红宝书 6,529 词看图记忆扩充。按书内顺序完成 301–500，并把词义缺失、图片唯一性、人工 QA 准入状态和批次交接机制做实。

## 2. 已完成

### Batch 004：301–400

- 完成 100 个词的逐词场景设计与原创 SVG。
- 新增原创 SVG 资产：patch、eye、percent、hourglass、memorial、speech、train。
- 对跨批次重复画面做全局检查，并调整 manner / massive 等重复设计。
- 根据首要义项修订 scope、secure、temporal、tend、track、vain、mature 等场景。
- 联系表由 Microsoft Edge 加载 100/100。

### Batch 005：401–500

- 完成 100 个词的逐词场景设计与原创 SVG。
- 覆盖 opera、operate、operation、opponent、throughout、teenager、technology、underlie、unify、universe、variance、wage 等词。
- 对 seem、throughout、teenager 审查原始 APKG Examples 字段，多条例句中文译文支持其核心义项。
- 三个词补入私有 lexicon，状态为 reviewed_from_source_examples，并保留 meaning_evidence。
- 联系表由 Microsoft Edge 加载 100/100。

### 全量视觉索引与准入门

- 当前累计 5 个批次，book_order 1–500。
- 生成扩充 SVG：500 张；SHA-256 全局唯一：500。
- 每张图片 640×480、4:3、无 SVG text 节点，不在图片中印英文答案。
- 每个批次 manifest 与 QA_REPORT 都记录 semantic_review_status=pending_human_qa、default_learning_enabled=false。
- 500 张图目前只代表已生成、结构有效、浏览器可加载；尚未完成逐张人工语义 QA，也没有接入默认学习 UI。
- 词义状态：6,480 条 Definition 抽取成功；3 条由原始 Examples 译文复核；46 条仍需复核。
- 新增私有文件 .local/visual-expansion/meaning-review-queue.json，保存剩余 46 个待复核词。

## 3. 关键工程改动

- scripts/scene_illustrations.py：新增语义 props 和 train SVG。
- scripts/render_visual_expansion_batch.py：扩展 asset validation；manifest 与 QA_REPORT 增加 human-QA gate。
- scripts/build_visual_expansion_index.py：输出 6,529 词索引、批次状态、词义证据和独立 review queue。
- scripts/preview_visual_batch.mjs：按批次动态生成标题，输出 PNG 与 HTML 联系表。
- tests/test_visual_expansion_batch.py：增加 Batch 004/005、全量 500 图 hash/XML/答案泄露和准入状态测试。
- tests/test_visual_expansion_assets.py：检查新增 props 与 train 资产。
- tests/test_visual_expansion_index.py：检查 500 图索引、3 条人工复核证据和 46 条待复核队列。
- package.json：增加批次 prepare / render / preview / index 命令。
- README.md、docs/visual-expansion-plan.md、docs/feasibility-and-roadmap.md：同步当前状态与后续路线。

## 4. 验证证据

| 检查 | 结果 |
|---|---|
| Python 全量测试 | 48/48 PASS |
| 前端测试 | 31/31 PASS |
| TypeScript + Vite 生产构建 | PASS |
| 500 张 SVG 完整性 | 500/500 文件存在、hash 匹配、XML 合法、无 text 节点 |
| SHA-256 全局去重 | 500/500 唯一 |
| Edge 联系表加载 | 5 批 × 100/100 |
| 私有数据 Git ignore | lexicon、index、review queue、scene-design、SVG 均被忽略 |
| git diff --check | PASS；只有既有 LF/CRLF 提示 |

## 5. 当前真实状态与限制

- 原有可运行学习 UI 仍使用 100 词样板；本轮没有替换样板媒体、FSRS 数据或用户学习记录。
- 500 张扩充图未进入默认学习目录，原因是人工语义 QA 尚未完成。
- 自动化验证不等于图片语义准确，也不等于能在 2–3 秒内想起正确义项。
- 尚未开展长期延迟回忆对照实验，不声称记忆效果提升。
- 46 个词义缺失项仍待逐项核验，不自动猜测。
- 没有创建 Git commit，也没有推送 GitHub。

## 6. 下一步

1. 从 Batch 001–005 联系表开始人工语义审核，优先检查抽象词、多义词、动作词和容易误解的隐喻。
2. 将问题分为 clear / unclear / misleading，定点修订，不推翻无问题的图片。
3. 继续 Batch 006：book_order 501–600；先核对 100 词词义，再设计场景和渲染。
4. 继续审查剩余 46 个 meaning-review-queue 词条；只有源证据支持时才补词义。
5. 完成至少一批人工 QA 后，再决定是否把批准批次接入学习 UI；不得把 pending_human_qa 设为默认可学。

## 7. 复现命令

- python -m unittest discover -s tests -p "test_*.py" -v
- npm.cmd test
- npm.cmd run build
- git diff --check
- python scripts/prepare_visual_batch.py --start 501 --end 600
- python scripts/render_visual_expansion_batch.py --batch b006-0501-0600
- node scripts/preview_visual_batch.mjs .local/visual-expansion/batches/b006-0501-0600
- python scripts/build_visual_expansion_index.py
