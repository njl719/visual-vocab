# 2027 红宝书 6,529 词看图记忆扩充计划

- 启动：2026-11-03
- 目标：把现有 100 词样板扩展为覆盖完整 6,529 词的视觉记忆系统。
- 数据边界：红宝书源数据、词义、逐词场景设计和扩充图片均保存在 .local/，不提交公开 GitHub。

## 当前基线

- 主词表：6,529 个有序词条，book_order 1..6529 完整，稳定 ID 唯一。
- 原有 100 词样板继续保留，不被扩充批次覆盖。
- APKG Definition 字段为 6,480 词提取到至少一个中文义项。
- seem、throughout、teenager 另通过原始 Examples 字段中的多条中文译文完成逐项复核。
- book_order 719 的 other 已依据 Oxford Learner's Dictionaries 动词词条补义并保留来源记录。
- 当前 6,484 词有可用义项，45 词仍在私有复核队列 .local/visual-expansion/meaning-review-queue.json。
- Batch 001–015 已覆盖书内顺序 1–1500，生成 1,500 张 640×480 SVG。
- 1,500 张 SVG 的 SHA-256 全局唯一；15 张联系表各记录 Edge 100/100 加载。
- 所有扩充图仍标记 pending_human_qa，default_learning_enabled=false；尚未进入默认学习 UI。
- 当前 prepared=1,600，designed=1,500，illustrated=1,500，pending_illustration=5,029。
- 2026-11-03 UTF-8 审计发现 323 条旧 memory_cue 被 ASCII 问号替代；已依据词义、词性和原场景重新编写。原始确切文本不可恢复，修复来源与逐词映射保存在 .local/visual-expansion/cue-reconstruction.json。原有 1,200 张 SVG 字节未改变。

## 当前进度（2026-11-03）

| 项目 | 当前状态 |
|---|---:|
| 全量词条 | 6,529 |
| 有可用词义 | 6,484 |
| 仍需词义复核 | 45 |
| 已准备 | 1,600 |
| 已完成逐词设计 | 1,500 |
| 已生成 SVG | 1,500 / 6,529（22.97%） |
| 待生成 SVG | 5,029 |
| SVG 全局 SHA-256 | 1,500 / 1,500 唯一 |
| 记忆线索完整性 | 1,500 / 1,500 有效；323 条旧线索已重建 |
| 人工语义 QA | 尚未完成 |
| 默认学习 UI 接入 | 尚未开始；当前 UI 仍为 100 词样板 |

## 扩充方式

按红宝书书内顺序分批，每批 100 词。每批先核对词义与词性，再建立逐词场景设计，随后渲染 SVG、生成 manifest 和联系表，执行结构、hash、答案泄露和浏览器加载检查。只有完成独立人工语义 QA 的批次才可以进入默认学习目录。

不采用一次性通用模板批量出图，也不直接为 6,529 词生成照片级图片，以避免相似、含糊或错误联想，以及素材体积和替换成本失控。

## 每批质量闸门

1. 词义来源明确，词性和义项有据可查。
2. 主要义项有清晰视觉锚点，抽象词使用关系、动作或因果场景。
3. 多义词按义项组织，不把无关意思挤进同一张难懂的拼贴图。
4. 形近词、近义词在构图或场景上有区分线索。
5. 图中不印英文词头，不泄露看图回忆答案。
6. SVG 有效、4:3、640×480，并可在 Edge 桌面和手机尺寸加载。
7. 联系表抽检通过，修订原因和反馈可追踪。
8. 结构检查通过不等于语义验收通过；未完成人工 QA 的词进入 pending_human_qa。
9. 记忆线索必须是有效 UTF-8 文本，不允许空值、ASCII 问号替代或 Unicode replacement character；scene-design 与 manifest 必须一致。
10. 缺失词义不猜测；只有可靠原始证据支持时才补回，并保留证据说明。

## 批次计划

- Batch 000：现有 100 词样板，保留作为设计基准，不重编号。
- Batch 001–066：按书内顺序覆盖 1–6529，每批 100 词；Batch 066 为 6501–6529（29 词）。
- Batch 001–015：已生成 1–1500。
- Batch 014：1301–1400 已完成 100 个场景和 SVG，Edge 联系表 100/100；仍待人工语义 QA。
- Batch 015：1401–1500 已完成 100 个场景和 SVG，Edge 联系表 100/100；仍待人工语义 QA。
- Batch 016：1501–1600 已准备 100 个词条，100/100 有可用中文义项，needs-review=0；尚未设计和渲染。
- Batch 017：下一批，1601–1700，尚未准备。
- 45 个缺义项词作为独立 meaning-review queue 跟踪；有可靠来源后回填原 book_order，不另起图像批次。

## 应用集成

- 保留原 100 词样板数据和学习记录。
- 全量词库按稳定 ID 接入，不以数组位置作为持久化身份。
- 图片路径使用 batch + book_order 和稳定 ID，不能复用样板的 001.svg 命名空间。
- 原有学习 UI 仍使用 100 词样板；未完成人工 QA 的扩充批次不默认出现在每日新词中。
- UK/US 音频与原有 FSRS 记录按稳定 ID 迁移或复用，不重置历史。
- 只有通过人工语义 QA 的批次才进入默认学习目录；生成完成、结构通过和浏览器加载成功都不能代替语义批准。

## 不做的事

- 不猜测纸质书页码；源包没有可靠页码时继续保留 null。
- 不把源例句、音频或词库派生内容上传到公开 GitHub。
- 不把“图像已生成”说成“语义审核通过”或“记忆效果已验证”。
- 不因追求 6,529 数量而降低语义正确性。
- 不重置、清理或覆盖现有 Git 脏工作区；提交前必须整体审查。

## 本轮结果与复现

- 全量词义索引：.local/visual-expansion/lexicon.json。
- 私有索引：.local/visual-expansion/index.json。
- 缺义项队列：.local/visual-expansion/meaning-review-queue.json。
- 逐词修复记录：.local/visual-expansion/cue-reconstruction.json。
- Batch 001–015 的 scene-design、SVG、manifest、QA_REPORT 和联系表均保存在 .local/visual-expansion/batches/。
- 4 条疑似源字段混杂/词义错位的词条复核标记：.local/visual-expansion/lexicon-content-review-queue.json（license、anchor、concern、message）；不修改原始词库，需回看 APKG 原字段。
- 每个扩充图 manifest 明确标记 semantic_review_status=pending_human_qa、default_learning_enabled=false。

下一步：完成 Batch 016（1501–1600）的逐词 scene-design、SVG、manifest、QA_REPORT 和联系表，然后准备 Batch 017（1601–1700）。
