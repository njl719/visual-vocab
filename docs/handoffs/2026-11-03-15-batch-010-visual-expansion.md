# Handoff 15：Batch 010（901–1000）视觉扩充

- 日期：2026-11-03
- 项目：Visual Vocab
- 设备：LAPTOP-SD9M89R4
- RDC 账户：3472118136@qq.com（3472）
- 分支：visual-vocab
- 基础提交：19a9bd889d2f642fef1d8d0eef85a3f35e1a66ff
- Git 工作区：保留此前所有未提交修改；本阶段未 reset、clean、commit 或 push。

> 文档恢复说明：原 Handoff 15 的中文正文曾被非 UTF-8 写入流程替换为 ASCII 问号。本文件根据仍存的批次词条、scene-design、manifest、QA_REPORT、测试文件和可辨认的历史验证记录重建。无法恢复的原句不伪装成原文。

## 1. 本批目标与结果

完成 2027 红宝书 book_order 901–1000（Batch 010）。

- 100/100 词条完成词义与词性核对。
- 100/100 词条完成逐词 scene-design。
- 生成 100 张 640×480、4:3 原创 SVG。
- 生成 scene-manifest.json、QA_REPORT.json、contact-sheet.html 和 contact-sheet.png。
- 历史联系表记录为 Edge 100/100 加载。
- Batch 001–010 累计 1,000 张 SVG，跨批次 SHA-256 1,000/1,000 唯一。
- 批次 manifest 保持 semantic_review_status=pending_human_qa、default_learning_enabled=false。

## 2. 设计与修订记录

- 新增并验证 prop:rake SVG 原语，用于耙子场景。
- phrase 的麦克风资产从不受支持的 instrument:microphone 修正为 prop:microphone。
- 对 setback、perish 等场景进行语义对齐修订。
- flourish 场景使用果树、日出和水的组合表现繁荣、生长。
- other（book_order 719）此前已由 Oxford Learner's Dictionaries 动词词条复核，不属于本批新词。

## 3. 历史验证记录

| 检查 | 记录结果 |
|---|---:|
| Batch 010 词条 | 100/100 |
| Batch 010 scene-design | 100/100 |
| Batch 010 SVG | 100/100 |
| Edge 联系表 | 100/100 |
| 全局 SVG SHA-256 | 1,000/1,000 唯一 |
| Python 测试 | 55/55 PASS |
| 前端测试 | 31/31 PASS |
| TypeScript + Vite 生产构建 | PASS |
| git diff --check | PASS |

这些是本批原始交接中保留下来的历史记录；当前完整测试结果以最新交接为准。

## 4. 当时的全局状态

- 红宝书主词条：6,529。
- 可用中文义项：6,484。6,480 条来自 APKG Definition；seem、throughout、teenager 由原始 Examples 译文复核；other 由 Oxford Learner's Dictionaries 词典条目复核。
- 仍需词义复核：45。
- 已生成图片：1,000/6,529（15.32%）；待生成：5,529。
- Batch 001–010 覆盖书内顺序 1–1000。
- 1,000 张图均为 pending_human_qa；结构、hash 和浏览器加载检查不等于逐张人工语义批准。
- 默认学习 UI 仍使用 100 词样板；未修改样板图片、FSRS 卡片或学习记录。

## 5. 本轮文件与私有边界

新增私有批次文件位于 .local/visual-expansion/batches/b010-0901-1000/，包括 words.json、scene-design.json、images/*.svg、scene-manifest.json、QA_REPORT.json 和联系表。工程文件包括 scripts/scene_illustrations.py、scripts/render_visual_expansion_batch.py、tests/test_visual_expansion_batch.py、tests/test_visual_expansion_index.py 和相关文档。红宝书衍生内容仍由 .gitignore 排除。

## 6. 后续发现与修复

2026-11-03 的全量 UTF-8 审计发现本批 100 条 memory_cue 实际存储为 ASCII 问号。原始中文线索没有找到可恢复副本，因此本批 100 条线索已依据原词义、词性和既有 scene layers/background 重新编写，并记录在 .local/visual-expansion/cue-reconstruction.json。

- scene-design.json 与 scene-manifest.json 已同步。
- QA_REPORT 增加 memory_cue_integrity=reconstructed_and_utf8_verified。
- 100 张 SVG 文件字节保持不变，未重画、未覆盖。
- 新增自动化测试，防止问号替代和 Unicode replacement character 再次进入场景线索。

## 7. 下一步

1. 完成 Batch 011（1001–1100）及后续批次的逐词场景生产。
2. 对所有已生成图片逐张进行人工语义 QA，记录 clear / unclear / misleading。
3. 只修订有明确问题的场景，并在每次修订后检查全局 SHA-256 唯一性。
4. 45 个 meaning-review 项只在可靠来源证据支持时补义，不猜测。
5. 未通过人工 QA 的图片继续保持 pending_human_qa，不进入默认每日学习。

## 8. 复现命令

- python -m unittest discover -s tests -p "test_*.py" -v
- npm.cmd test
- npm.cmd run build
- git diff --check
- python scripts/prepare_visual_batch.py --start 1001 --end 1100
- python scripts/render_visual_expansion_batch.py --batch b011-1001-1100
- node scripts/preview_visual_batch.mjs .local/visual-expansion/batches/b011-1001-1100
- python scripts/build_visual_expansion_index.py
