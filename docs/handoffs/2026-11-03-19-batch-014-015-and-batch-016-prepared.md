# Handoff 19：Batch 014–015 完成与 Batch 016 准备

- 日期：2026-11-03
- 项目：Visual Vocab
- 设备：LAPTOP-SD9M89R4
- RDC 账户：3472118136@qq.com（3472）
- 项目路径：C:/Users/南金林/Desktop/Visual Vocab
- 分支：visual-vocab
- HEAD：19a9bd889d2f642fef1d8d0eef85a3f35e1a66ff
- 远端：upstream -> https://github.com/designfuchen/word-atlas.git
- 当前应用默认学习 UI：仍为原 100 词样板；扩充图片未接入默认新词流程。

## 1. 本轮起点

先读取 Handoff 18、visual-expansion-plan、README、feasibility-and-roadmap、Batch 014/015 词表、渲染脚本、索引构建脚本和相关测试，再继续执行。

Handoff 18 的起点为 Batch 014（1301–1400）已准备，尚未设计。当前已完成 Batch 014 和 Batch 015，Batch 016 已准备。

## 2. Batch 014：1301–1400

- 100/100 词条有中文义项。
- 100/100 完成逐词 scene-design。
- 采用 34 种场景背景和 100 组不同三元素组合。
- 生成 100 张独立 640×480、4:3 SVG。
- 生成 scene-manifest.json、QA_REPORT.json、contact-sheet.html、contact-sheet.png。
- Edge 联系表加载 100/100。
- 渲染前预检发现两个 schema 问题并修复：将不支持的 prop:clock 改为 instrument:clock；将不支持的 school 背景改为 campus。
- 最终所有资产和背景通过 renderer schema 验证。
- manifest 保持 semantic_review_status=pending_human_qa、default_learning_enabled=false。

## 3. Batch 015：1401–1500

- 100/100 词条有中文义项。
- 100/100 完成逐词 scene-design。
- 100 组不同三元素组合，27 种场景背景。
- 生成 100 张独立 640×480、4:3 SVG。
- 生成 manifest、QA_REPORT 和联系表；Edge 联系表加载 100/100。
- 预检发现并修复不支持的 school 背景、instrument:microphone 资产，以及两组重复的三元素组合；最终 100 组组合唯一、全部资产/背景通过 renderer 验证。
- 联系表视觉抽检未见明显空白或损坏图。该检查不等于逐词语义批准。
- manifest 保持 pending_human_qa，默认学习关闭。

### 3.1 独立词条内容复核队列

Batch 015 的源词条中发现 4 项需要回看 APKG 原始字段边界：

| 词头 | 书内顺序 | 当前问题 |
|---|---:|---|
| license | 1446 | POS 标注为 v.，词义串含额外 n. 内容；英文注释提到 official document，但中文义项未清楚对应“许可证” |
| anchor | 1452 | 英文注释提到广播主持人，中文义项没有明确写出“主持人” |
| concern | 1477 | 释义串混入一段解释性文字和字母编号，不像干净的词义字段 |
| message | 1496 | 释义串中出现“购物；买东西”，可能存在字段错位 |

- 私有记录：.local/visual-expansion/lexicon-content-review-queue.json
- 已保留原始 lexicon，不擅自删除、改写或推断释义。
- 新增回归测试，确保这 4 条内容异常队列与 45 条缺义项队列分开，不混为一类。

## 4. Batch 016（1501–1600）已准备

- 路径：.local/visual-expansion/batches/b016-1501-1600/
- 词条：100/100。
- 中文义项：100/100。
- needs-review：0。
- 尚未创建 scene-design、manifest 或 SVG。
- Batch 016 是下一轮的实际起点。

## 5. 最新全局状态

| 指标 | 当前值 |
|---|---:|
| 红宝书总词条 | 6,529 |
| 有可用中文义项 | 6,484 |
| 缺义项待来源复核 | 45 |
| 额外源内容异常标记 | 4 |
| 已准备 | 1,600 |
| 已完成逐词设计 | 1,500 |
| 已生成 SVG | 1,500 |
| 视觉覆盖率 | 22.97% |
| 尚未生成 SVG | 5,029 |
| SVG SHA-256 全局唯一 | 1,500/1,500 |
| 有效 memory_cue | 1,500/1,500 |
| 已渲染批次 | 15 |
| 人工语义 QA | 尚未完成 |
| 默认学习 UI | 原 100 词样板 |

所有 15 个已渲染批次的 manifest 均保持 pending_human_qa，default_learning_enabled=false。

## 6. 自动化与数据完整性验证

| 验证 | 结果 |
|---|---:|
| Python 自动化测试 | 64/64 PASS |
| 前端测试 | 34/34 PASS |
| TypeScript + Vite 生产构建 | PASS |
| Batch 014 Edge 联系表 | 100/100 |
| Batch 015 Edge 联系表 | 100/100 |
| SVG 数量 | 1,500 |
| 全局 SHA-256 唯一 | 1,500/1,500 |
| SVG XML 结构 | 1,500/1,500 PASS |
| viewBox 640×480 | 1,500/1,500 PASS |
| SVG 无 text 节点 | 1,500/1,500 PASS |
| memory_cue 与 manifest 一致 | 1,500/1,500 PASS |
| cue 问号/U+FFFD 检查 | 0 个问题 |
| manifest 状态越权 | 0 个 |
| Batch 016 有义项 | 100/100 |
| Batch 016 needs-review | 0 |
| README/路线图 UTF-8 | 无 replacement character 或问号损坏 |
| git diff --check | PASS；有 LF/CRLF 提示，无 whitespace error |

全局审计确认：1,500 张 SVG hash 全局唯一；1,500 条 memory_cue 均非空、无 ASCII 问号或 U+FFFD，且与 manifest 一致；全部 manifest 仍处于待人工 QA 状态。

## 7. Git 与私有数据保护

- 当前 HEAD 未变化：19a9bd889d2f642fef1d8d0eef85a3f35e1a66ff。
- 本轮没有 commit、push、reset、clean。
- 当前 Git 索引存在一个已 staged 的 .gitignore 变更，内容仅为 __pycache__/ 和 *.py[cod]；本轮没有新 stage，也没有修改或撤销该 staged 变更。
- 工作区还有多项此前未提交的项目改动；不要为了本轮交接擅自整理或提交。
- upstream 仍指向 designfuchen/word-atlas；未新建项目远端。
- git check-ignore 已确认 Batch 014 scene-design、Batch 015 SVG 和 lexicon-content-review-queue.json 均由 .local/ 规则忽略。
- 红宝书源数据、词义、逐词场景设计、图片与内容复核队列仍留在本机私有目录。
- 未修改原 100 词样板、学习进度或 FSRS 历史。

## 8. 文档更新

- README.md：更新到 1,500 张、15 批、Batch 016 已准备及最新验证数。
- docs/visual-expansion-plan.md：更新全局计数、批次状态、内容异常队列和下一步。
- docs/feasibility-and-roadmap.md：更新 22.97% 覆盖率、测试结果、风险和后续路线。
- 本文件为最新交接；Handoff 18 保留为历史快照，不覆盖。

## 9. 下一步执行顺序

1. 先读取本 handoff 和 Batch 016（1501–1600）词表。
2. 对 100 个词逐词设计场景，重点区分近义词、多义词、抽象概念与易混词。
3. 预检所有背景和资产；确保 100 组视觉组合不重复。
4. 渲染 100 张 SVG，生成 manifest、QA_REPORT 和联系表。
5. Edge 联系表检查、全局 hash、cue integrity、Python、前端和生产构建测试。
6. 准备 Batch 017（1601–1700）。
7. 对 license、anchor、concern、message 回看 APKG 原始字段，只有来源证据支持才修正词义；不得静默清洗。
8. 继续保留人工语义 QA 闸门；扩充图不得提前进入默认学习。
9. 之后再设计 6,529 词 UI 集成方案，确保原 100 词样板、用户历史与 FSRS 不被覆盖。

## 10. 复现入口

- Batch 016 词条：.local/visual-expansion/batches/b016-1501-1600/words.json
- 设计文件：.local/visual-expansion/batches/b016-1501-1600/scene-design.json（待创建）
- 渲染：python scripts/render_visual_expansion_batch.py --batch b016-1501-1600
- 联系表：node scripts/preview_visual_batch.mjs .local/visual-expansion/batches/b016-1501-1600
- 索引：python scripts/build_visual_expansion_index.py
- Python 测试：python -m unittest discover -s tests -p "test_*.py" -v
- 前端测试：npm.cmd test
- 生产构建：npm.cmd run build
- 空白检查：git diff --check
