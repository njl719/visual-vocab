# Visual Vocab

**Visual Vocab** 是一个以 2027 版考研英语《红宝书》为目标词库的看图记词平台。本项目基于开源项目 Word Atlas 改造，保留其学习会话、FSRS 复习、图鉴与响应式界面的技术基础。

> 当前状态：2027 红宝书 6,529 词已核验并私有提取；当前默认学习 UI 仍以原 100 词样板为准。视觉扩充已覆盖书内顺序 1–1600 与 Batch 016，共 1,700 张原创 640×480 SVG，分为 15 个批次；Batch 016（1501–1600）已准备，100/100 有义项、0 条待复核。1,700 张图 SHA-256 全局唯一，15 张联系表每批 Edge 加载 100/100。所有扩充图仍待人工语义 QA，未进入默认学习；45 个缺义项词和 4 个词条内容异常分别保留复核队列。人工 QA 的工具链已就绪：`scripts/qa_triage.py` 预审分诊（338 条标记、113 个构图碰撞簇）+ 应用内审核台（`#/qa`，合格/退回判定回写批次）+ `scripts/qa_apply.py` 落盘。

## 项目目录

- src/：React、TypeScript 学习应用。
- data/redbook-2027/：可提交的词库 Schema、CSV 模板和字段说明。
- .local/redbook-2027/：本机私有原始资料、词库草稿、逐词场景设计、图片与音频，不进入 Git。
- .local/visual-expansion/：全量词义索引、扩充批次、逐词场景设计、SVG、manifest、联系表和 QA 报告；不进入 Git。
- scripts/：词库校验、私有词库构建、场景插画生成与预览工具。
- tests/：自动化测试。
- docs/WORDLIST_AUDIT.md：词表来源与逐条核验记录。
- docs/feasibility-and-roadmap.md：可行性评估、完成度与路线图。
- docs/visual-expansion-plan.md：6,529 词视觉扩充方案。
- docs/handoffs/：每阶段交接报告。

## 当前技术基线

- 上游项目：designfuchen/word-atlas
- 本地分支：visual-vocab
- 上游远端：upstream，仅指向原仓库
- 当前基础提交：19a9bd889d2f642fef1d8d0eef85a3f35e1a66ff
- 技术栈：React 19、TypeScript、Vite 6、Node.js 22、Python 3.10、ts-fsrs 5
- 原有学习进度与 FSRS 逻辑暂不重构；红宝书词库使用独立 dataset ID，避免污染原 IELTS 数据。

## 词库准入规则

1. 每个词条必须有 2027 版来源定位：章节/分组、Unit、原书顺序和页码。
2. 每个词条必须有唯一 ID、标准化词头、词性、核心释义、来源记录与核验状态。
3. 只有 verification_status=verified 的词条才能进入 100 词样板。
4. 样板按五类各 20 词组织：具体名词、动作动词、属性词、抽象概念、易混/多义词。
5. 例句和视觉记忆场景优先原创；不复制未经授权的书籍释义、例句、插画或第三方卡包媒体。
6. 原始购书资料、扫描件、私有词表与用户学习记录仅保存在被 Git 忽略的 .local/ 目录。

## 开发与验收

首次安装依赖：npm ci

启动开发服务器：npm run dev

生产预览（PWA 生效，可“添加到主屏幕”当 APP 用）：npm run preview

前端构建：npm run build

前端测试：npm test

初见自评桌面/手机浏览器验收（先启动 5201 端口的生产预览）：npm run test:ui:intro

红宝书数据校验：python -m unittest discover -s tests -p test_validate_redbook.py -v

场景图重建：npm run build:scene-manifest，然后 npm run build:scenes

场景图结构校验：npm run check:scenes

场景图联系表（先启动 5201 端口生产预览）：npm run preview:scenes

样板词源一致性检查：npm run check:sample-candidates

QA 预审分诊（只读，产出 .local/visual-expansion/qa-triage/）：python -I scripts/qa_triage.py

图片 QA 审核台：开发或预览服务器下访问 #/qa（「我的」页有入口；合格/退回判定可同步到管线）

审核判定回写批次（先在审核台点「同步到管线」）：python -I scripts/qa_apply.py

单词数据校验 CLI：python scripts/validate_redbook.py --input PATH --require-verified --expected-count 100

全量视觉批次（Batch 016 已准备，下一步完成逐词设计）：

- Batch 016 词条：.local/visual-expansion/batches/b016-1501-1600/words.json
- 完成逐词 scene-design 后渲染：python scripts/render_visual_expansion_batch.py --batch b016-1501-1600
- 生成联系表：node scripts/preview_visual_batch.mjs .local/visual-expansion/batches/b016-1501-1600
- 重建总索引：python scripts/build_visual_expansion_index.py

当前工作机已安装项目依赖。每次修改后都应重新运行相关测试和生产构建；UI 自评验收脚本使用本机 Microsoft Edge，通过独立临时浏览器上下文测试，不会改动用户日常浏览器的学习记录。

## 授权与来源

- Word Atlas 代码与界面技术资产遵循上游 MIT License。
- 上游词库内容、插画与录音按其 CONTENT_LICENSE.md 声明为 CC BY 4.0，署名要求和权利范围限制见 THIRD_PARTY_NOTICES.md。
- 红宝书原书内容与第三方 Anki 卡包不因其代码仓库采用 MIT 而自动获得再分发授权。
- 用户提供的原书资料仅用于个人核对与私有数据构建，不上传到公开 Git 仓库。
- 逐词场景设计、私有词库和源媒体保存在 .local/；公开脚本只保留通用生成逻辑。

## 交接入口

每次阶段性交付都在 docs/handoffs/ 新增 Markdown 报告。报告记录本轮实际改动、验证命令及结果、未完成项、风险和下一位执行者的起点。

### 2026-11-03 场景显示与图片反馈

- 学习页的大图按原始 SVG 4:3 比例完整显示，不再使用正方形裁切。
- 看图题答题后可反馈图片是否清晰、含糊或容易误导；反馈仅作为本地内容审查数据，不影响记忆评分。
- 验证：前端 31/31；Python 59/59；TypeScript + Vite 生产构建通过；git diff --check 通过。

### 2026-11-03：6,529 词视觉扩充启动

- 已从本地 2027 红宝书 APKG 的 Definition 字段提取全量词义索引：6,529 条中 6,480 条至少有一个中文义项。
- 词义索引保存在 .local/visual-expansion/lexicon.json，不进入公开仓库。
- 扩充按每批 100 词进行；每批先完成词义核验、逐词场景设计，再生成独立 SVG。

### 2026-11-03：1,500 词视觉扩充

- Batch 001–015 已覆盖红宝书书内顺序 1–1500，生成 1,700 张全局 SHA-256 唯一的 640×480 SVG；每批联系表在 Edge 中加载 100/100。
- 词义状态：6,480 条来自 Definition 字段；seem、throughout、teenager 依据原始 Examples 译文复核；other（book_order 719）依据 Oxford Learner's Dictionaries 动词词条复核；45 条缺义项仍在私有复核队列。另对 license、anchor、concern、message 建立 4 条独立词条内容复核标记，不擅自改写源词库。
- 所有扩充图标记为 pending_human_qa，default_learning_enabled=false；未接入默认学习 UI。UTF-8 审计重建 323 条旧 memory_cue，原始确切措辞不可恢复；修复记录保存在 .local/visual-expansion/cue-reconstruction.json。
- Batch 014、015 已分别生成 100 张场景图并通过 Edge 联系表 100/100；Python 64/64、前端 34/34、生产构建通过。最新阶段交接：docs/handoffs/2026-11-03-19-batch-014-015-and-batch-016-prepared.md。
