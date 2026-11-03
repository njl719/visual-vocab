# Handoff 16：Batch 011（1001–1100）视觉扩充

- 日期：2026-11-03
- 项目：Visual Vocab
- 设备：LAPTOP-SD9M89R4
- RDC 账户：3472118136@qq.com（3472）
- 分支：visual-vocab
- 基础提交：19a9bd889d2f642fef1d8d0eef85a3f35e1a66ff
- Git 工作区：继承此前未提交修改；未 reset、clean、commit 或 push。

> 文档恢复说明：原 Handoff 16 的中文正文曾被非 UTF-8 写入流程替换为 ASCII 问号。本文件根据批次数据、scene-design、manifest、QA_REPORT、测试文件和可辨认的历史验证记录重建。无法恢复的原句不伪装成原文。

## 1. 本批目标与结果

完成 2027 红宝书 book_order 1001–1100（Batch 011）。

- 100/100 词条完成词义审查。
- POS 审计记录为 99/100 完全一致；rely 的 APKG 词性标签为 phr. v.，红宝书主词表记录为 v.。该差异被记录，没有擅自修改原书词性。
- 100/100 词条完成逐词 scene-design。
- 生成 100 张 640×480、4:3 原创 SVG。
- 生成 scene-manifest.json、QA_REPORT.json、contact-sheet.html 和 contact-sheet.png。
- 历史联系表记录为 Edge 100/100 加载。
- Batch 001–011 累计 1,100 张 SVG，跨批次 SHA-256 1,100/1,100 唯一。
- 批次 manifest 保持 semantic_review_status=pending_human_qa、default_learning_enabled=false。

## 2. 设计与修订记录

- 新增 prop:toast 和 prop:chips 两种原创 SVG 食物资产。
- 首轮全局 hash 检查发现 choice 与 option 的画面重复；已重新设计 choice 场景并复查全局 hash，1,100/1,100 唯一。
- locality 与 area 的场景背景做了区分，分别使用 park 与 market 语境。
- 对 choice 与 option 的选择语义做了场景区分，避免只靠相同勾号图标表达近义词。

## 3. 历史验证记录

| 检查 | 记录结果 |
|---|---:|
| Batch 011 词条 | 100/100 |
| Batch 011 POS 审计 | 99/100 完全一致，1 项差异已记录 |
| Batch 011 scene-design | 100/100 |
| Batch 011 SVG | 100/100 |
| Edge 联系表 | 100/100 |
| 全局 SVG SHA-256 | 1,100/1,100 唯一 |
| Python 测试 | 57/57 PASS |
| 前端测试 | 31/31 PASS |
| TypeScript + Vite 生产构建 | PASS |
| git diff --check | PASS |

这些是本批原始交接中保留下来的历史记录；当前完整测试结果以最新交接为准。

## 4. 当时的全局状态

- 红宝书主词条：6,529。
- 可用中文义项：6,484。
- 仍需词义复核：45。
- 已生成图片：1,100/6,529（16.85%）；待生成：5,429。
- Batch 001–011 覆盖书内顺序 1–1100。
- 1,100 张图均为 pending_human_qa；联系表加载和结构检查不等于逐张人工语义批准。
- 默认学习 UI 仍使用 100 词样板；没有替换样板图片、FSRS 卡片或用户学习记录。

## 5. 本轮文件与私有边界

新增私有批次文件位于 .local/visual-expansion/batches/b011-1001-1100/，包括 words.json、scene-design.json、images/*.svg、scene-manifest.json、QA_REPORT.json 和联系表。工程文件包括 scripts/scene_illustrations.py、scripts/render_visual_expansion_batch.py、tests/test_visual_expansion_batch.py、tests/test_visual_expansion_index.py 和相关文档。红宝书衍生内容仍保存在 .local/，不进入公开 Git。

## 6. 后续发现与修复

2026-11-03 的全量 UTF-8 审计发现本批 100 条 memory_cue 实际存储为 ASCII 问号。原始中文线索没有找到可恢复副本，因此本批 100 条线索已依据原词义、词性和既有 scene layers/background 重新编写，并记录在 .local/visual-expansion/cue-reconstruction.json。

- scene-design.json 与 scene-manifest.json 已同步。
- QA_REPORT 增加 memory_cue_integrity=reconstructed_and_utf8_verified。
- 100 张 SVG 文件字节保持不变，未重画、未覆盖。
- 新增自动化测试，防止问号替代和 Unicode replacement character 再次进入场景线索。

## 7. 下一步

1. 完成 Batch 012（1101–1200）和后续批次。
2. 对已生成图片逐张进行人工语义 QA，记录 clear / unclear / misleading。
3. 对 rely 的词性差异保留原书主词表记录，并在来源审计中继续追踪，不用 APKG 标签静默覆盖。
4. 45 个 meaning-review 项只在可靠来源证据支持时补义。
5. 未通过人工 QA 的图片继续保持 pending_human_qa，不进入默认每日学习。

## 8. 复现命令

- python -m unittest discover -s tests -p "test_*.py" -v
- npm.cmd test
- npm.cmd run build
- git diff --check
- python scripts/prepare_visual_batch.py --start 1101 --end 1200
- python scripts/render_visual_expansion_batch.py --batch b012-1101-1200
- node scripts/preview_visual_batch.mjs .local/visual-expansion/batches/b012-1101-1200
- python scripts/build_visual_expansion_index.py
