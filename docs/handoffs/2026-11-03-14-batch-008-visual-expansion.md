# Handoff 14：Batch 008（701–800）视觉扩充

- 日期：2026-11-03
- 项目目录：C:\Users\南金林\Desktop\Visual Vocab
- 设备：LAPTOP-SD9M89R4
- RDC 账户：3472118136@qq.com
- 分支：visual-vocab
- 基础提交：19a9bd889d2f642fef1d8d0eef85a3f35e1a66ff
- Git 工作区：继承此前未提交改动；本轮未 reset、clean、commit 或 push。

## 1. 本轮目标与结果

继续 2027 红宝书 6,529 词视觉扩充，完成 Batch 008（book_order 701–800）。

- 成功准备 100 个词条，100/100 均有可用中文义项。
- 完成 100 个逐词 scene-design，使用主语义锚点和两个上下文线索。
- 生成 100 张独立 640×480、4:3 原创 SVG。
- 生成 scene-manifest.json、QA_REPORT.json、contact-sheet.html 和 contact-sheet.png。
- Microsoft Edge 联系表加载 100/100。
- Batch 001–008 累计 800 张 SVG，跨批次 SHA-256 800/800 唯一。
- 所有扩充图仍标记 semantic_review_status=pending_human_qa、default_learning_enabled=false；不进入默认每日学习。

## 2. 第 719 号 other：词性与词义来源审计

最初 lexicon 中 other（book_order 719）标记为 v.，但本地 APKG Definition 内嵌的 Oxford adjective/pronoun 子词条没有呈现动词义，故一度进入 needs_review。

审计过程：

1. 本地 APKG 的 WordForms 字段列出 others、othered、othering，支持动词词形。
2. Oxford Learner's Dictionaries 独立的 other verb 词条明确标注 verb，列出 others / othered / othering，并定义为把某人视为与自己截然不同并如此对待。
3. 官方词条：https://www.oxfordlearnersdictionaries.com/definition/english/other_2
4. 因此保留原词库 v. 词性，补充译义“把某人视为与自己截然不同的人；将某人当作异类对待（他者化）”。
5. lexicon 中记为 meaning_status=reviewed_from_dictionary，保留词典来源、URL 和核查日期；index builder 单独统计 dictionary review，不混入 source-example review。

当前词义状态：
- APKG Definition 抽取：6,480 词。
- 原始 Examples 复核：seem、throughout、teenager，共 3 词。
- 词典复核：other，共 1 词。
- 当前可用义项：6,484 / 6,529。
- 仍需词义复核：45，继续留在 meaning-review-queue.json。

## 3. 场景设计与修订

- 100 个场景均使用逐词 memory_cue。
- other 的场景以群体把一个人划为异类的视觉关系表现动词义，不再把它画成普通“其他物品”。
- mention 的麦克风资源最初误写为 instrument:microphone；预检发现 renderer 只允许 prop:microphone，已修正为受支持资产。
- 测试对 receipt 资产家族的断言也已校正为 paper:receipt。
- 未把上述资源/测试问题隐藏；最终 Batch 008 渲染成功，100/100 图像各不相同。

## 4. 验证证据

| 检查 | 结果 |
|---|---|
| Batch 008 词条准备 | 100/100 有义项 |
| Batch 008 scene-design | 100/100 |
| Batch 008 SVG | 100/100 |
| Edge 联系表 | 100/100 加载 |
| 全局 SVG SHA-256 | 800/800 唯一 |
| Python 全量测试 | 52/52 PASS |
| 前端测试 | 31/31 PASS |
| TypeScript + Vite 生产构建 | PASS |
| git diff --check | PASS；仅有既有 LF/CRLF 提示 |

## 5. 全局真实状态

- 总词条：6,529。
- 可用中文义项：6,484；仍需词义复核：45。
- 已准备、设计并生成图片：800/6,529（12.25%）。
- 待生成图片：5,729。
- Batch 001–008 已完成生成。
- 800 张图仍为 pending_human_qa；联系表加载和结构检查不等于逐张全尺寸语义 QA。
- 原学习 UI 仍使用原 100 词样板；未改动原样板图片、FSRS 卡片或用户学习记录。
- 未声称图片已提升长期记忆效果；没有把扩充图接入默认学习目录。

## 6. 本轮文件变更

- 新增私有数据：
  - .local/visual-expansion/batches/b008-0701-0800/words.json
  - .local/visual-expansion/batches/b008-0701-0800/scene-design.json
  - .local/visual-expansion/batches/b008-0701-0800/images/*.svg
  - .local/visual-expansion/batches/b008-0701-0800/scene-manifest.json
  - .local/visual-expansion/batches/b008-0701-0800/QA_REPORT.json
  - .local/visual-expansion/batches/b008-0701-0800/contact-sheet.{html,png}
  - 更新 .local/visual-expansion/lexicon.json、index.json、meaning-review-queue.json
- 更新：
  - scripts/build_visual_expansion_index.py
  - tests/test_visual_expansion_batch.py
  - tests/test_visual_expansion_index.py
  - README.md
  - docs/visual-expansion-plan.md
- 红宝书派生词库、逐词设计、SVG 与联系表仍处于 Git ignore 私有目录。

## 7. 下一步

1. 从 Batch 009（801–900）继续，先核对词义和词性，再做逐词场景。
2. 针对 Batch 001–008 的抽象词、多义词和易混词做逐张全尺寸语义 QA，使用 clear / unclear / misleading 记录。
3. 只修订有明确问题的场景；每次修订重新检查跨批次 hash 唯一性。
4. 对剩余 45 个 meaning-review 项逐条寻找原始来源证据，保留审计链。
5. 未经人工 QA 不开放到默认学习 UI；保留原 100 词样板与 FSRS 历史。

## 8. 复现命令

- python -m unittest discover -s tests -p "test_*.py" -v
- npm.cmd test
- npm.cmd run build
- git diff --check
- python scripts/prepare_visual_batch.py --start 801 --end 900
- python scripts/render_visual_expansion_batch.py --batch b009-0801-0900
- node scripts/preview_visual_batch.mjs .local/visual-expansion/batches/b009-0801-0900
- python scripts/build_visual_expansion_index.py
