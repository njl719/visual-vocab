# Handoff 17：Batch 012（1101–1200）视觉扩充与 Batch 013 准备

- 日期：2026-11-03
- 项目目录：C:/Users/南金林/Desktop/Visual Vocab
- 设备：LAPTOP-SD9M89R4
- RDC 账户：3472118136@qq.com
- 分支：visual-vocab
- HEAD：19a9bd889d2f642fef1d8d0eef85a3f35e1a66ff
- Git 工作区：保留原有修改；未 stage、commit、push、reset 或 clean。

> 文档恢复说明：原 Handoff 17 的中文正文曾被非 UTF-8 写入流程替换为 ASCII 问号。本文件根据私有批次文件、索引、manifest、QA_REPORT、测试文件和可辨认的历史验证记录重建。无法恢复的原句不伪装成原文。

## 1. Batch 012 完成结果

完成 book_order 1101–1200：

- 100/100 词条完成词义和词性审查。
- 100/100 词条完成逐词 scene-design。
- 生成 100 张 640×480、4:3 原创 SVG。
- 生成 scene-manifest.json、QA_REPORT.json、contact-sheet.html 和 contact-sheet.png。
- 历史 Edge 联系表记录为 100/100 加载。
- 新增并验证 prop:toaster SVG 资产，用于 appliance 场景。
- Batch 001–012 累计 1,200 张 SVG，跨批次 SHA-256 1,200/1,200 唯一。
- Batch 012 的 manifest 保持 semantic_review_status=pending_human_qa、default_learning_enabled=false。

## 2. Batch 013 已准备

- 路径：.local/visual-expansion/batches/b013-1201-1300/
- 书内顺序：1201–1300。
- 词条：100/100。
- 中文义项：100/100 有可用义项。
- needs-review.json：0。
- 词义与词性来自私有 APKG lexicon，未自动猜测。
- 尚未创建 scene-design.json、scene-manifest.json 或 SVG；因此 Batch 013 目前是 prepared，不是 design_ready 或 rendered。

## 3. 当前全局状态

- 全量词条：6,529，book_order 1–6529 连续且稳定 ID 唯一。
- 可用中文义项：6,484。6,480 条来自 APKG Definition；seem、throughout、teenager 由原始 Examples 译文复核；other 由 Oxford Learner's Dictionaries 动词词条复核。
- 仍需词义复核：45，保存在 meaning-review-queue.json。
- 已准备：1,300。
- 已完成逐词设计：1,200。
- 已生成图片：1,200/6,529（18.38%）；待生成：5,329。
- Batch 001–012 覆盖 book_order 1–1200。
- 所有扩充图仍为 pending_human_qa；没有接入默认学习 UI。
- 原学习 UI 仍使用 100 词样板，FSRS 和历史学习记录没有被扩充批次改写。

## 4. 历史验证记录

| 检查 | 记录结果 |
|---|---:|
| Batch 012 词条 / 词义 | 100/100 |
| Batch 012 POS 审计 | 100/100 |
| Batch 012 scene-design / SVG | 100/100 |
| Edge 联系表 | 100/100 |
| 全局 SVG SHA-256 | 1,200/1,200 唯一 |
| Python 测试 | 59/59 PASS |
| 前端测试 | 31/31 PASS |
| TypeScript + Vite 生产构建 | PASS |
| git diff --check | PASS |

这些是本批原始交接中保留下来的历史记录；当前完整测试结果以最新交接为准。

## 5. 本轮文件与私有边界

- Batch 012 的 words.json、scene-design.json、images/*.svg、manifest、QA_REPORT 和联系表均在 .local/visual-expansion/。
- Batch 013 的 words.json 与 needs-review.json 已准备。
- prop:toaster 的 renderer 支持和专项测试已加入。
- tests/test_visual_expansion_batch.py 与 tests/test_visual_expansion_index.py 已覆盖 1,200 张图及 Batch 013 prepared 状态。
- .local/ 继续被 Git 忽略；没有将 APKG、词库、场景设计、音频或图片推送到 GitHub。

## 6. 后续发现与修复

2026-11-03 的全量 UTF-8 审计发现 Batch 012 的 100 条 memory_cue 实际存储为 ASCII 问号。原始中文线索没有找到可恢复副本，因此本批 100 条线索已依据原词义、词性和既有 scene layers/background 重新编写，并记录在 .local/visual-expansion/cue-reconstruction.json。

- scene-design.json 与 scene-manifest.json 已同步。
- QA_REPORT 增加 memory_cue_integrity=reconstructed_and_utf8_verified。
- 100 张 SVG 文件字节保持不变。
- 新增全量 cue integrity 自动化测试，修复前检测到 323 条损坏，修复后通过。

## 7. 下一步

1. 从 Batch 013（1201–1300）开始设计 100 个独立场景。
2. 完成渲染、manifest、QA_REPORT 和联系表。
3. 检查跨批次 SHA-256 唯一性；保持 SVG 不含英文答案文字。
4. 运行 Python 测试、前端测试、生产构建和 git diff --check。
5. 继续保持 pending_human_qa 与 default_learning_enabled=false，直到人工语义 QA 完成。

## 8. 复现命令

- python scripts/render_visual_expansion_batch.py --batch b012-1101-1200
- node scripts/preview_visual_batch.mjs .local/visual-expansion/batches/b012-1101-1200
- python scripts/build_visual_expansion_index.py
- python -m unittest discover -s tests -p "test_*.py" -v
- npm.cmd test
- npm.cmd run build
- git diff --check
