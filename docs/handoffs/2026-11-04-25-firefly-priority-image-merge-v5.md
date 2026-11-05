# Visual Vocab · Firefly 图像语义审查与 v5 合并交接

- 日期：2026-11-04
- 项目：`C:\Users\南金林\Desktop\Visual Vocab`
- 设备：`LAPTOP-SD9M89R4`
- 当前分支：`visual-vocab`

## 1. 本轮目标与读取范围

按“先读取现状，再决定改什么”的顺序执行。已读取项目关键说明和状态材料：`README.md`、`START_HERE.md`、pipeline/visual-expansion 说明、词表审计、2026-11-04 的 handoff 20–24、Firefly pilot README/QA/manifest/report、priority image queue、manual visual review ledger，以及对应的图片生成、预览和打包脚本。

项目包含 6,529 个词条、66 个 visual-expansion batches。没有逐个人工检查全部 6,529 张 SVG；本轮只对明确选出的原始 SVG 做精确渲染和逐词语义对照，不能把 76 张抽查写成全库审计完成。

本机指定的 continuity skill 文件路径 `D:\ClaudeWorkspace\Projects\research_quality_skills_20261014\research-continuity-auditor\SKILL.md` 在本设备未找到，因此没有声称执行该本机 Skill。项目自身交接和审计材料作为本轮可信状态依据。

## 2. 本轮图像工作

### v3 分支
- 通过 Adobe Firefly 生成 10 张新 PNG。
- 9 张建议替换：defy、fashionable、delay、candidate、educate、fascinate、generous、scorn、seemingly。
- underlying 虽生成了冰山备选图，但原 house/foundation SVG 已足够表达“潜在的、根本的”，因此保留原图。
- scorn 共生成 3 次；前两次因轻蔑情绪表达不清而拒绝，第三次才进入候选包。
- v3 累计包：19 张（原 v2 的 10 张 + 本轮 9 张）。

### 并行 v4 分支
在共享的 `priority-replacements-v4` 目录发现另一组独立完成的工作。读取其对照预览、manifest、QA report 和 generation log 后确认新增 4 张语义清晰的候选图：identity、identification、judgement、jurisdiction。该分支已自检通过，累计包为 23 张。没有覆盖或改写该分支。

### 本轮隔离的 v4b 分支
为避免与共享 v4 目录发生写入冲突，本轮 10 张 PNG 和脚本隔离到：
`.local\image-audit\generated\20261104\priority-replacements-v4-batch-20261104-2\`

新增候选：accessory、characteristic、aggressive、compensate、comply、endorse、outrage、govern、enforce、entail。全部通过原图/新图对照，10 张均建议替换。另审查并保留 5 张原图：leading、legitimate、following、guarantee、fling。

### v5 合并包
发现 v4 与 v4b 有 19 张共同的 v3 基础资产。合并时以 v4 的 23 张为底，只追加 v4b 的 10 张新资产，不重复复制共同的 19 张：

- v4 分支：23 张
- v4b 独有新增：10 张
- v5 合并包：**33 张唯一候选图**

v5 ZIP：
`.local\image-audit\generated\20261104\priority-replacements-v5-merge-20261104\priority-replacements-v5-merge.zip`

SHA-256：
`ca5924b7ca4da6b2585fc110800a054987f0e1225c44bd67d8a6e98532d65e21`

ZIP 大小：3,882,658 bytes。33 张 WebP 全部完成包内解码、SHA-256、字节数和 ZIP 成员一致性校验；平均 WebP PSNR 为 41.31 dB。

## 3. 最新视觉审查账本

`.local\image-audit\full-audit-20261104\manual_visual_review_20261104.json`

当前账本：76/6,529 张精确 SVG 已完成定向视觉审查。

| 决策 | 数量 |
|---|---:|
| alternate_recommended | 33 |
| retain_original | 41 |
| content_review_required | 2 |
| 合计 | 76 |

两个内容问题仍为 handicap、assault，需要先核对词典义项，不能用新图掩盖词义数据问题。

历史快照保留：
- `manual_visual_review_20261104_v1.json`：24 条
- `manual_visual_review_20261104_v2.json`：61 条
- 当前 JSON/MD：76 条

## 4. 关键交付路径

- v3 对照预览：`.local\image-audit\generated\20261104\priority-replacements-v3\comparison-preview-v3.html`
- 并行 v4 对照预览：`.local\image-audit\generated\20261104\priority-replacements-v4\comparison-preview-v4.html`
- 本轮 v4b 对照预览：`.local\image-audit\generated\20261104\priority-replacements-v4-batch-20261104-2\comparison-preview-v4b.html`
- 本轮 v4b 生成日志：同目录 `firefly-generation-log.json`
- 本轮 v4b prompts：同目录 `firefly-prompts-v4b.md`
- 本轮 v4b 逐词决策：同目录 `batch-review-v4b.md`
- v5 manifest：`.local\image-audit\generated\20261104\priority-replacements-v5-merge-20261104\package\manifest.json`
- v5 build report：同目录 `PACK_BUILD_REPORT.json`
- v5 merge notes：同目录 `MERGE_NOTES.md`

## 5. 保护与完整性边界

- 所有原始 SVG 保留，原图 SHA-256 在审查时核验。
- 新 Firefly PNG 与 WebP 只进入 `.local\image-audit\generated\`，没有替换原始 SVG。
- v5 manifest 明确 `enabledByDefault=false`、`activeIndexModified=false`、`originalSvgModified=false`。
- 没有修改活动词图索引，没有接入学习页面，没有部署。
- v4、v4b 原始分支包均保留，v5 是独立合并产物。
- 本轮没有 stage、commit 或 push。

## 6. GitHub 与工作树状态

GitHub connector 当前登录为 `njl719`。本地仓库 remote 是 `upstream https://github.com/designfuchen/word-atlas.git`；GitHub 返回该仓库对当前账号为 `pull=true, push=false`。因此本轮只做本地文件交付，没有尝试 push，也没有创建或改写远端仓库。

检查时工作树已有 25 个 tracked modified 文件和 18 个 untracked 项；它们属于已有并行工作，全部保留。本轮新增 handoff 文件；`.local` 生成产物被 Git ignore。没有读取或改动本地认证文件。未执行 commit。

## 7. 下一步

1. 先由用户查看 v4、v4b 两份对照预览，确认 33 张候选图是否符合记忆教学风格。
2. 只有得到明确批准后，才设计可回滚的 active-index 接入方案；先备份索引，再做字段级映射和应用回归测试。
3. 继续从 priority queue 小批量审查原始 SVG；只有语义确有问题才生成替换图。
4. 单独核验 handicap、assault 的词典义项，解决数据问题后再决定图像。
5. GitHub push 需要先解决当前账号对 upstream 的写权限，或由用户指定可写的个人仓库；不能绕过权限。

**当前可信结论：33 张替换候选已打包并通过完整性校验，但全部仍是未启用的候选资源；原始 6,529 张图及活动学习映射未被本轮修改。**
