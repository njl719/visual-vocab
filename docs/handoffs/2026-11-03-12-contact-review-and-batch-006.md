# Handoff 12：联系表视觉复核与 Batch 006（501–600）

- 日期：2026-11-03
- 项目目录：C:\Users\南金林\Desktop\Visual Vocab
- 设备：LAPTOP-SD9M89R4
- RDC 账户：3472118136@qq.com
- 分支：visual-vocab
- 基础提交：19a9bd889d2f642fef1d8d0eef85a3f35e1a66ff
- Git 工作区：保留原有未提交改动；本轮未 reset、clean、commit 或 push。

## 1. 当前总进度

- 红宝书总词条：6,529。
- 有可用中文义项：6,483。
  - 6,480 条来自原始 APKG Definition 字段。
  - seem、throughout、teenager 另经原始 Examples 字段的多条例句译文逐项复核。
- 仍需词义复核：46，见 .local/visual-expansion/meaning-review-queue.json。
- Batch 001–006 已覆盖 book_order 1–600，生成 600 张独立原创 SVG（9.19%）。
- 剩余 5,929 词待生成图片。
- 600 张图 SHA-256 全局唯一，全部 640×480、4:3、无 SVG text 节点。
- 六批联系表在 Microsoft Edge 均加载 100/100。
- 所有扩充图仍为 pending_human_qa，default_learning_enabled=false；没有接入默认学习 UI。

## 2. 联系表视觉复核

已逐一查看 Batch 001–006 的六张联系表，完成的是 overview-level 视觉检查，不是 600 张图片的逐张全尺寸人工语义批准。

观察结论：
- SVG 风格、画布比例、色彩和主体布局整体一致，没有发现整批渲染损坏或联系表缺图。
- 具体物体和动作词在缩略图层面通常能看出视觉锚点。
- 抽象词、多义词和近义词簇仍需要逐张全尺寸检查；同一类词共享人物、箭头、图表等视觉元素，存在混淆风险。
- 仅凭联系表缩略图不能批准语义正确性，也不能证明 2–3 秒回忆效果。

本轮针对 overview 审查发现的几处弱线索做了定点修订：
- Batch 004：massacre 增加群体纪念语境；offspring 增加早期生命元素。
- Batch 005：seemingly 与 seem 分开；unlike 与 opposite 分开；vary 与 variable / variance 分开。
- 修改后重新渲染 Batch 004、005，并重新生成联系表；两批 Edge 加载均为 100/100。

## 3. Batch 006：501–600

- 完成 100 个词的词义核对和逐词 scene-design。
- 词条覆盖 wander、weigh、whisper、yield、zigzag、zone、zoom、knit、aggravate、allocate、compete、compliment、employment、encounter、specialist、speculate、accommodate、accountant、bias、birth 等。
- 新增原创 SVG 资产：zigzag、camera、knitting、alien、bell。
- 100 张 SVG 生成成功，100/100 不同；联系表 100/100 加载。
- 所有 100 个词均有中文义项；本批没有新增 meaning-review 项。

## 4. 工程和索引

- scripts/scene_illustrations.py：新增 5 个原创 SVG props。
- scripts/render_visual_expansion_batch.py：新增 props 白名单，继续强制三层语义、有效 SVG、答案无文字，并在 manifest / QA_REPORT 保留人工 QA 准入门。
- scripts/build_visual_expansion_index.py：总索引更新为 6,529 词、600 张已渲染图片、5,929 张待生成图片、46 条词义待复核。
- 私有索引：.local/visual-expansion/index.json。
- 私有复核队列：.local/visual-expansion/meaning-review-queue.json。
- README、视觉扩充计划和可行性路线图已更新为 600 词状态。

## 5. 验证证据

| 检查 | 结果 |
|---|---|
| Python 全量测试 | 49/49 PASS |
| 前端测试 | 31/31 PASS |
| TypeScript + Vite 生产构建 | PASS |
| SVG 文件完整性 | 600/600 文件存在、hash 匹配、XML 合法、无 text 节点 |
| SHA-256 全局去重 | 600/600 唯一 |
| Edge 联系表 | 6 批 × 100/100 |
| 新增资产测试 | zigzag、camera、knitting、alien、bell、train 等均通过 |
| 私有数据 Git ignore | lexicon、index、review queue、scene-design、SVG 均被忽略 |
| git diff --check | PASS；只有既有 LF/CRLF 提示 |

## 6. 当前真实状态与边界

- 原有学习 UI 仍使用 100 词样板；本轮没有替换样板图片、FSRS 数据或历史学习记录。
- 600 张扩充图已生成并完成联系表 overview 检查，但逐张全尺寸语义 QA 尚未完成。
- 不得把 600 张图标记为已批准或直接开放到每日新词。
- 尚未进行图片记忆收益实验，不声称视觉图已提升长期记忆。
- 46 个词义缺失项不猜测；继续寻找原始来源证据。
- 没有创建 Git commit，也没有推送 GitHub。

## 7. 下一步

1. 对 Batch 001–006 的抽象词、多义词和近义词簇做逐张全尺寸 QA，记录 clear / unclear / misleading。
2. 只修订具体有问题的场景，不因整体风格一致而批量推翻已有图。
3. 从 Batch 007（book_order 601–700）继续；先核对词义，再设计和渲染。
4. 继续审查 46 个 meaning-review-queue 词条；只有原始来源支持时才补义项。
5. 通过 QA 的批次才进入默认学习 UI；保留 100 词样板和现有学习记录。

## 8. 复现命令

- python -m unittest discover -s tests -p "test_*.py" -v
- npm.cmd test
- npm.cmd run build
- git diff --check
- python scripts/prepare_visual_batch.py --start 601 --end 700
- python scripts/render_visual_expansion_batch.py --batch b007-0601-0700
- node scripts/preview_visual_batch.mjs .local/visual-expansion/batches/b007-0601-0700
- python scripts/build_visual_expansion_index.py
