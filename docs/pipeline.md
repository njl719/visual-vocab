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

## 质量边界

自动校验覆盖结构、字段、顺序、引用、文件存在性和浏览器加载，不覆盖语义正确性。插画必须由用户或审校者确认目标义项表达正确；图片能加载不等于图片能帮助记忆。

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
