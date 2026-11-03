# Handoff 13：Batch 007（601–700）视觉扩充

- 日期：2026-11-03
- 项目目录：C:\\Users\\南金林\\Desktop\\Visual Vocab
- 设备：LAPTOP-SD9M89R4
- RDC 账户：3472118136@qq.com
- 分支：visual-vocab
- 基础提交：19a9bd889d2f642fef1d8d0eef85a3f35e1a66ff
- Git 工作区：继承原有未提交改动；本轮未 reset、clean、commit 或 push。

## 1. 本轮目标与结果

继续 2027 红宝书 6,529 词视觉扩充，按 book_order 完成 Batch 007（601–700）。

- 成功准备 100 个词条，均有可用中文义项。
- 完成 100 个逐词 scene-design，使用一个主语义锚点和两个上下文线索。
- 生成 100 张独立 640×480、4:3 原创 SVG。
- 生成 scene-manifest.json、QA_REPORT.json、contact-sheet.html 和 contact-sheet.png。
- Microsoft Edge 联系表加载 100/100。
- 扩充图仍标记 semantic_review_status=pending_human_qa、default_learning_enabled=false，不进入默认每日学习。

## 2. 本批词汇覆盖

601–700：charge、charm、chase、demand、democracy、democratic、demographic、demonstrate、denote、denial、deny、department、depend、dependent、deposit、depress、emerge、emergency、eminent、emotion、fear、fearful、feature、federal、federation、feed、feedback、feeling、fertile、goal、goods、govern、government、governor、gradual、graduate、grand、grant、heap、heal、health、healthy、hesitate、highlight、highly、immediate、immense、immerse、immigrant、imminent、immune、likely、likelihood、likewise、self、selfish、choke、chop、circumstance、cite、claim、clear、border、bore、born、bother、acquire、acquisition、act、action、activate、active、activity、actual、acute、despise、despite、energetic、energy、enforce、engage、engagement、fold、folk、follow、following、force、fore、forecast、foresee、forge、grim、grasp、grip、gross、ground、group、guarantee、guard、include。

## 3. 质量审计与修复

- 首次全局 hash 检查发现 1 组重复画面：Batch 004 的 quick 与本批 active。
- 已重构 active 场景为 workshop 中齿轮持续运转并完成任务，重新渲染后全局复查 700/700 SHA-256 唯一。
- 首轮测试还发现 Batch 007 专项测试错误地断言了未使用的资产名称；已改为检查本批实际 manifest 中存在的语义资产。
- 当前 100 张图均通过 SVG XML、viewBox、无 text 节点、manifest/hash、词义和 memory cue 结构检查。

## 4. 验证证据

| 检查 | 结果 |
|---|---|
| Batch 007 词条准备 | 100/100 有义项 |
| Batch 007 SVG | 100/100 |
| Edge 联系表 | 100/100 加载 |
| 全局 SVG SHA-256 | 700/700 唯一 |
| Python 全量测试 | 50/50 PASS |
| 前端测试 | 31/31 PASS |
| TypeScript + Vite 生产构建 | PASS |
| git diff --check | PASS；仅有既有 LF/CRLF 提示 |

## 5. 全局真实状态

- 总词条：6,529。
- 有可用中文义项：6,483；仍需词义复核：46。
- 已准备、设计并生成图片：700/6,529（10.72%）。
- 待生成图片：5,829。
- 批次 Batch 001–007 已完成生成。
- 700 张图均为 pending_human_qa；overview 联系表检查不能替代逐张全尺寸语义 QA。
- 原学习 UI 仍使用原 100 词样板；没有改动原样板图片、FSRS 卡片或用户学习记录。
- 没有声称图片已提升长期记忆效果；没有把扩充图接入默认学习目录。
- 46 个词义复核项继续保留在 .local/visual-expansion/meaning-review-queue.json，不猜测补义。

## 6. 本轮文件变更

- 新增私有数据：
  - .local/visual-expansion/batches/b007-0601-0700/words.json
  - .local/visual-expansion/batches/b007-0601-0700/scene-design.json
  - .local/visual-expansion/batches/b007-0601-0700/images/*.svg
  - .local/visual-expansion/batches/b007-0601-0700/scene-manifest.json
  - .local/visual-expansion/batches/b007-0601-0700/QA_REPORT.json
  - .local/visual-expansion/batches/b007-0601-0700/contact-sheet.{html,png}
  - .local/visual-expansion/index.json
- 更新：
  - tests/test_visual_expansion_batch.py
  - tests/test_visual_expansion_index.py
  - docs/visual-expansion-plan.md
  - README.md
- 所有红宝书派生词库、逐词设计、SVG 与联系表仍处于 Git ignore 私有目录。

## 7. 下一步

1. 继续从 Batch 008（701–800）开始，先核对词义和词性，再做逐词场景。
2. 开始针对 Batch 001–007 抽象词、多义词和易混词进行逐张全尺寸语义 QA，使用 clear / unclear / misleading 记录，不把缩略图检查当作批准。
3. 只修订有明确问题的场景；每次修订重新检查跨批次 hash 唯一性。
4. 对 46 个 meaning-review 项逐条寻找原始来源证据，保留审计链。
5. 未经人工 QA 不开放到默认学习 UI；保留 100 词样板与现有 FSRS 历史。

## 8. 复现命令

- python -m unittest discover -s tests -p "test_*.py" -v
- npm.cmd test
- npm.cmd run build
- git diff --check
- python scripts/prepare_visual_batch.py --start 701 --end 800
- python scripts/render_visual_expansion_batch.py --batch b008-0701-0800
- node scripts/preview_visual_batch.mjs .local/visual-expansion/batches/b008-0701-0800
- python scripts/build_visual_expansion_index.py
