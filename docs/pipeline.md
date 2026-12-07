# 内容生成流程 / Content pipeline

本文件保留上游 Word Atlas 的公开内容生产说明，并补充本项目 2027 红宝书私有样板的独立流水线。红宝书衍生内容只写入被 Git 忽略的 .local/，不得复制到 dist/ 或公开仓库。

## 上游 Word Atlas 内容流水线

上游 Atlas 生成脚本位于 scripts/atlas/，凭据只从环境变量或仓库外目录读取。中间产物写入被 Git 忽略的 .local/forge/，可断点续跑。

1. 词头：.local/forge/headwords.json。
2. 词条文本：gen_text.py，按上游规范生成原创释义和例句。
3. 插画：gen_images.py，按词条场景描述生成图片。
4. 发音：gen_word_audio.py。
5. 例句朗读：gen_sentence_audio.py。
6. 编译：build_atlas.py。
7. 校验：npm run check:atlas。

## 2027 红宝书私有样板场景插画流水线

1. .local/redbook-2027/scene-design.json 保存仅本机可见的逐词场景设计；scripts/create_scene_manifest.py 读取私有样板与设计文件，要求词头集合精确匹配，生成 .local/redbook-2027/scene-manifest.json。
2. scripts/scene_illustrations.py 读取场景清单，使用项目原创 SVG 原语绘制背景、主体与两个语境线索，输出 images/001.svg 至 images/100.svg。
3. scripts/build_private_catalog.py 生成私有词条目录与媒体映射。若对应 SVG 已存在则保留场景插画；仅在图片缺失时才生成通用 sparkle SVG 占位图，避免重建词库时覆盖场景图。
4. scripts/preview_scene_contact_sheet.mjs 通过本机 Microsoft Edge 逐张加载 100 个私有媒体路由，生成带词头索引的联系表 .local/redbook-2027/scene-contact-sheet.png。
5. tests/test_scene_illustrations.py 检查 100 词覆盖、每图三层构图、SVG XML、画面不含英文词头、媒体映射与文件路径一致、场景设计留在 .local/，以及词库重建不会覆盖场景图。

执行命令：

- npm run build:scene-manifest
- npm run build:scenes
- npm run check:scenes
- npm run preview:scenes
- npm run check:sample-candidates

## 质量边界与权威语义规范

本流水线的全部视觉准入分层（Tier 0–Tier 4）、六大硬排除规则与多风格视觉策略（`searched-photo` / `searched-art` / `generated-photo` / `generated-anime` / `generated-cinematic` / `warm-gouache`，统一 `512×512` WebP ≤ 150 KB、零文字/零水印）、Stage D 五选一（`best-of-5`）与三评委盲审批注生图协议（`jury-5-to-critique-gen`）、既有高质插画「先检查、好图保留」保护法则、音频文本原子绑定（`audioEx`/`audioEx2` 严格同文校验与 IPA 零 HTML 泄露）以及四域授权边界，统一以权威规范 **[语义工程规范 v2.2](SEMANTIC_ENGINEERING_SPEC.md)** 为准。

自动结构校验覆盖字段、顺序、引用、文件存在性和浏览器加载，但不代替语义正确性；正式学习路径中的插画与音频必须通过可审计账本及自动化语义门禁验证：

- 语义视觉晋级账本：`node scripts/build_semantic_visual_ledger.mjs`（输出 `.local/image-audit/semantic-promo-20261201/approved-matches.json`，不入 Git；当前已审覆盖 **`6,529 / 6,529` = 100.0%** [`excludedTotal = 0`]，含 `100` 样板 WebP + `4,423` CC BY 4.0 Atlas WebP + **`2,006`** DEV 归一化本地 `512×512` WebP [均 $\le 150\text{ KB}$，G8 溯源：`240` `best-of-5`、**`1,744`** `jury-5-to-critique-gen`，Wave 15 清零最后 4 张 `firefly-v44` 遗留旧图]，**`必考词` `1,853/1,853 = 100.0%`**、**`基础词` `3,669/3,669 = 100.0%`**、**`超纲词` `1,007/1,007 = 100.0%`**，全库 `6,529` 张生效图 SHA-256 全部唯一 [`0` 缺图、`0` 重复碰撞组]，`97` 条 v10 `hold` 零违例）
- 逐义项词性提取与词库洁净：`python scripts/extract_sense_pos.py`（从 APKG 提取 `.local/redbook-2027/sense-pos-map.json`，结合 `build_redbook_full_catalog.mjs` 与 `src/atlas/data.ts` `buildRedbookSenses()` 实现 `0` 条 `"待核"` 词性、`0` 条 HTML 实体词头泄露、`0` 条 `义：` 释义串行残留与 `0` 缺失 UK/US 音标）
- 局部生成图归一化：`python scripts/normalize_visual_approved.py`（512×512 q84 WebP，单图 ≤ 150 KB）
- Wave 14–15 全量补齐与存量精修闭环（`6,529/6,529 = 100.0%` + **`47 / 47`** 存量弱图升级 + **`4 / 4`** `firefly-v44` 旧图清零）：`node scripts/prepare_missing_art_queue.mjs` + `node scripts/merge_authored_prompts.mjs` → `python scripts/search_word_candidates.py` → 三评委盲审 + `python scripts/tally_showcase_jury.py` → `python scripts/generate_missing_art_batch.py` / 云端四维原生 512px 视觉 QA → `python scripts/ingest_completion_art.py`（写入 `best-of-5` / `jury-5-to-critique-gen` 完整溯源）
- 必考词深度学习富内容叠加与样板同步：`.local/redbook-2027/required-enrichment-1853.json`（覆盖全部 `1,853` 必考词 + `23` 基础样例词，补齐 `col`/`memoryCue`/`note` 100% 覆盖与 100 样板双例句）经 `.local/redbook-2027/sync_sample_100.py` 回写 `public/redbook/catalog.json`（零调试文案、零 `➫`、零乱空格）并由 `build_redbook_full_catalog.mjs` 合流；配合 `src/lib/confusables.ts`（280 组易混词）与 `src/lib/text.ts`（13,058 例句 0 漏配高亮）
- 本机合并词条音频映射：`python scripts/build_audio_map.py`（DEV UK/US 达 **`6,529 / 6,529` = 100.00%**，含 **`4,879`** 公开 Word Atlas 实录 + **`1,650`** 本地回退）
- 100 词样板 WebP 打包：`python scripts/prepare_appdeploy_100.py --pack-only`（`100/100` 512×512 WebP [`59` Word Atlas + `41` custom gouache]，零遗留 SVG，`200` MP3，`9.8–77.2 KB`）
- 全量目录编译：`npm.cmd run build:redbook-full-catalog`（当前产出 **`13,058`** 条双语例句 [`6,529/6,529 = 100.0%` 双例句覆盖、`0` 空例句]、`4,779` `audioEx`、`868` `audioEx2`，零 IPA HTML 泄露）
- 语义工程自动化门禁：`npm.cmd run check:semantic-spec -- --strict-local`（公开克隆自动降级校验 G1–G4；本机完整工作区自动全检 G1–G8，当前 **8/8 PASS，0 违例**，严格发布边界 `G3 PASS`）

## 授权与隐私边界

- 上游 Word Atlas 代码许可与上游内容许可分别遵循其 LICENSE 和 CONTENT_LICENSE 声明。
- 红宝书词库、APKG、源例句、源音频、逐词场景设计和原始例句映射只保存在本机 .local/。
- 公开脚本只保留通用生成逻辑，不硬编码整组红宝书样板词头。
- 不把 .local/ 中的词库、场景设计、联系表、媒体或学习进度提交到 GitHub。


## 6,529 词视觉扩充流水线（2026-11-03 启动）

- scripts/extract_visual_lexicon.py 只读本地 APKG Definition 字段，按稳定词条 ID 和 book_order 提取多义项中文释义，输出到 .local/visual-expansion/lexicon.json。
- 词义缺失的词条标记 needs_review，不自动猜测。
- 全量扩充按 100 词批次生产。每批独立保存场景设计、SVG、联系表和审核记录；路径使用批次和稳定 ID，不能复用样板 001.svg 的命名空间。
- 未通过语义抽检的图片不进入默认学习目录；批次完成后才逐步集成到全量学习 UI。
- 计划详见 docs/visual-expansion-plan.md。
