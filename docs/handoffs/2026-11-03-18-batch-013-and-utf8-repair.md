# Handoff 18：UTF-8 数据修复、Batch 013 完成与 Batch 014 准备

- 日期：2026-11-03
- 项目：Visual Vocab
- 设备：LAPTOP-SD9M89R4
- RDC 账户：3472118136@qq.com（3472）
- 项目路径：C:/Users/南金林/Desktop/Visual Vocab
- 分支：visual-vocab
- HEAD：19a9bd889d2f642fef1d8d0eef85a3f35e1a66ff
- 远端：upstream -> designfuchen/word-atlas
- Git 状态：原工作区存在多处未提交修改；本轮未 stage、commit、push、reset 或 clean。

## 1. 本轮先审计，再决定工作

先读取 README、可行性路线图、视觉扩充计划、pipeline、词库审计、此前 handoff 15–17、场景渲染器、批次准备/渲染/索引脚本、测试文件和私有词库索引。

确认的真实状态：

- 红宝书主词表：6,529 个词条，book_order 1–6529 连续，稳定 ID 唯一。
- 可用中文义项：6,484。
- 仍需来源复核：45，保存在 .local/visual-expansion/meaning-review-queue.json。
- Batch 001–012 已有 1,200 张 SVG；Batch 013 预先准备了 1201–1300。
- 重要产品事实：当前应用默认学习 UI 仍使用原 100 词样板；6,529 词词库和扩充图片尚未接入默认学习流程。不得把私有视觉索引误报为应用已完整上线。

## 2. 发现的数据完整性问题

对全部 scene-design.json 和交接文档执行 UTF-8 字节级审计，发现：

### 2.1 323 条 memory_cue 被替换为 ASCII 问号

| 批次 | 损坏条数 |
|---|---:|
| Batch 001 | 6 |
| Batch 002 | 1 |
| Batch 003 | 1 |
| Batch 004 | 5 |
| Batch 005 | 9 |
| Batch 007 | 1 |
| Batch 010 | 100 |
| Batch 011 | 100 |
| Batch 012 | 100 |
| 合计 | 323 |

Batch 006、008、009 本次没有发现此类线索损坏。损坏不是终端显示问题：原始文件字节中实际保存的是问号。通过 personal context 检索没有找到可恢复的原始逐词文本。

### 2.2 文档损坏

- Handoff 15、16、17 的部分中文正文被写成问号。
- docs/visual-expansion-plan.md 也有相同问题。
- 已依据仍存的批次 JSON、manifest、QA_REPORT、测试文件和可辨认的历史验证记录重建上述四份文档。
- 恢复文档明确标注“重建”，不把新写的内容冒充原文。
- README.md、docs/feasibility-and-roadmap.md 和 docs/visual-expansion-plan.md 已统一到最新批次进度。

## 3. 323 条线索修复

新建私有修复记录：

- .local/visual-expansion/cue-reconstruction.json
- 记录 323 个词头、重新编写的中文 memory_cue、依据和 original_exact_text_recovered=false。

修复依据是每个词条已有的首要中文义项、词性、原场景图层和背景。所有 323 条线索均重新编写为 UTF-8 中文；原始精确措辞无法恢复，因此不声称是原文恢复。

修复后：

- 受影响 9 个批次的 scene-design.json 已更新。
- 对应 scene-manifest.json 已重新生成并同步。
- QA_REPORT 增加 memory_cue_integrity=reconstructed_and_utf8_verified 和重建数量。
- 1,200 张原有 SVG 的 SHA-256 前后完全一致，未重画、未覆盖。
- 新增 tests/test_visual_cue_integrity.py，检查所有场景线索非空、不含 ASCII 问号和 U+FFFD，且与 manifest 完全一致。
- 测试先复现 323 项失败，再修复通过。

## 4. Batch 013（1201–1300）完成

- 100/100 词条有可用中文义项。
- 100/100 完成独立 scene-design，按词义选择背景、资产、构图和记忆线索。
- 生成 100 张 640×480、4:3 SVG。
- 生成 scene-manifest.json、QA_REPORT.json、contact-sheet.html 和 contact-sheet.png。
- Edge 联系表加载 100/100。
- 人工查看联系表：100 个图块均有内容，没有发现明显空白或损坏图；这只是联系表视觉抽检，不等于逐词语义 QA。
- Batch 001–013 合计 1,300 张 SVG，跨批次 SHA-256 1,300/1,300 唯一。
- Batch 013 manifest 保持 semantic_review_status=pending_human_qa、default_learning_enabled=false。

## 5. Batch 014（1301–1400）已准备

- 路径：.local/visual-expansion/batches/b014-1301-1400/
- 词条：100/100。
- 书内顺序：1301–1400。
- 中文义项：100/100。
- needs-review：0。
- 尚未创建 scene-design、manifest 或 SVG。
- 本次没有覆盖已存在目录；准备脚本在发现目录已存在时会拒绝覆盖。

## 6. 最新全局数据状态

| 指标 | 当前结果 |
|---|---:|
| 红宝书总词条 | 6,529 |
| 有可用中文义项 | 6,484 |
| 仍需词义复核 | 45 |
| 已准备 | 1,400 |
| 已完成逐词场景设计 | 1,300 |
| 已生成 SVG | 1,300 |
| 视觉覆盖率 | 19.91% |
| 尚未生成 SVG | 5,229 |
| SVG SHA-256 唯一 | 1,300/1,300 |
| 有效 memory_cue | 1,300/1,300 |
| 已重建的旧 memory_cue | 323 |
| 人工语义 QA | 尚未完成 |
| 默认学习 UI | 仍为原 100 词样板 |

全部 13 个已渲染批次的 manifest 顶层状态均为 pending_human_qa，default_learning_enabled=false。扩充图尚未进入默认学习流程。

## 7. 最终验证

| 验证 | 结果 |
|---|---:|
| Python 自动化测试 | 61/61 PASS |
| 前端测试 | 31/31 PASS |
| TypeScript + Vite 生产构建 | PASS |
| Batch 013 Edge 联系表 | 100/100 加载 |
| 全局 SVG SHA-256 | 1,300/1,300 唯一 |
| 全量 memory_cue 完整性 | 1,300/1,300 有效 |
| scene-design 与 manifest | 1,300/1,300 一致 |
| 文档问号损坏扫描 | 未发现仍有 >10 个 ASCII 问号的 Markdown 文档 |
| git diff --check | PASS；仅有 LF/CRLF 行尾提示，无 whitespace error |

## 8. GitHub 与数据安全

- 本地 Git 远端仍只有 upstream -> designfuchen/word-atlas。
- 未创建或推送 Visual Vocab 项目仓库。
- 未提交任何改动；当前工作树仍有大量既存修改和未跟踪工程文件。
- .local/ 下的 APKG、词库、音频、场景设计、SVG 和修复映射仍被 Git 忽略。
- 未修改原 100 词样板、用户学习历史或 FSRS 记录。

## 9. 下一步执行顺序

1. 对 Batch 014（1301–1400）逐词设计 100 个场景，避免套用同一图案；优先区分近义词和多义词。
2. 渲染 SVG、生成 manifest、QA_REPORT 和联系表。
3. 运行全局 hash、cue integrity、Python、前端和生产构建检查。
4. 准备 Batch 015（1401–1500），继续按 100 词推进。
5. 后续安排 1,300 张图的人工语义 QA；清楚、直观的图保留，误导图定点修订。
6. 在图像审核策略明确后，再设计完整 6,529 词的应用集成：全词库可浏览，默认学习资格与图片审核状态分离，不能让 pending 图进入默认新词。

## 10. 下一轮复现入口

- 读取本文件及 docs/visual-expansion-plan.md。
- Batch 014 词表：.local/visual-expansion/batches/b014-1301-1400/words.json。
- 完成逐词设计：在该目录创建 scene-design.json。
- 渲染：python scripts/render_visual_expansion_batch.py --batch b014-1301-1400。
- 联系表：node scripts/preview_visual_batch.mjs .local/visual-expansion/batches/b014-1301-1400。
- 索引：python scripts/build_visual_expansion_index.py。
- Python：python -m unittest discover -s tests -p "test_*.py" -v。
- 前端：npm.cmd test。
- 构建：npm.cmd run build。
- 空白检查：git diff --check。
