# Handoff 08：100 词场景插画 v2 与私有内容流水线

- 日期：2026-11-03
- 项目：Visual Vocab
- 工作目录：C:\Users\南金林\Desktop\Visual Vocab
- 设备：LAPTOP-SD9M89R4
- Remote Desktop Commander 账户：3472118136@qq.com（3472）
- Git 分支：visual-vocab
- 基础提交：19a9bd889d2f642fef1d8d0eef85a3f35e1a66ff
- 本轮未创建 Git commit，未推送 GitHub。

## 1. 本轮目标

继续完善 2027 红宝书看图记词 100 词样板。沿用已确定的方向：每词一图、统一原创 SVG 视觉、具体场景而非 emoji 占位、图片本身不印英文词头、逐词设计和红宝书衍生内容留在本机私有目录。

## 2. 实际完成

### 2.1 100 张原创场景图

- 100/100 词均有 SVG 场景图。
- 每张图由一个语义主体和两个语境线索构成，并使用对应环境背景。
- 当前设计覆盖 29 种背景、58 种主视觉资产。
- 100 张 SVG 的 SHA-256 均唯一。
- 图片统一为 640×480 SVG，画面不包含英文词头或其他文字节点。
- 主体尺寸已经放大，改善联系表中主体过小的问题。
- 图像为项目原创矢量场景，不是外部图片下载，也不是照片级/手绘级 AI 图。

### 2.2 修复两个重要工程问题

1. **图片文件命名与词序对齐**：渲染脚本现在按样板顺序输出 001.svg 至 100.svg，不再从词条 ID 截取末尾数字，避免图片和 media-map 对错词。
2. **词库重建不再覆盖插画**：build_private_catalog.py 只有在图片文件缺失时才生成通用 sparkle 占位图。已有场景图会被保留。已实际比较重建前后 001.svg 的 SHA-256，结果一致。

### 2.3 红宝书衍生内容隐私

- 逐词场景设计移至 .local/redbook-2027/scene-design.json。
- 4 条原创例句映射移至 .local/redbook-2027/original-examples.json。
- create_scene_manifest.py 只保留通用生成逻辑，从私有 scene-design.json 读取逐词配置。
- build_private_catalog.py 不再保留逐词 emoji 映射。
- check_sample_candidates.py 改为读取私有样板与 APKG 数据库进行通用核验，不再硬编码 100 个词头。
- .gitignore 已忽略 .local/、__pycache__/ 和 Python bytecode。
- 已确认 .local/ 被 Git 忽略。本轮未把词库、逐词设计、音频或图片联系表提交到 Git。

### 2.4 新增可复现工具

package.json 新增命令：

- npm run build:scene-manifest
- npm run build:scenes
- npm run check:scenes
- npm run preview:scenes
- npm run check:sample-candidates

preview_scene_contact_sheet.mjs 通过 Microsoft Edge 加载 100 个本地媒体路由，生成带编号和词头的联系表：

.local/redbook-2027/scene-contact-sheet.png

### 2.5 文档

- 更新 README.md：如实描述场景图 v2 和本地构建命令。
- 更新 docs/pipeline.md：分离上游 Atlas 流水线与红宝书私有场景流水线。
- 更新 docs/WORDLIST_AUDIT.md：更新图片、来源核验与测试证据。
- 更新 docs/feasibility-and-roadmap.md：修正图片阶段状态、当前完成度和下一步。
- 本文件作为本轮交接入口。

## 3. 验证证据

最终验证命令均使用 Windows PowerShell 下的 npm.cmd，避免本机 ExecutionPolicy 阻止 npm.ps1。

| 检查 | 结果 |
| --- | --- |
| 场景专项测试 | 7/7 通过 |
| Python 全量测试 | 32/32 通过 |
| 前端测试 | 27/27 通过 |
| 样板词源一致性 | 100/100 在原 APKG 中找到，缺失 0，五组各 20 |
| JSON Schema | 100 词通过，缺少/空页码可接受，未知字段拒绝 |
| TypeScript + Vite 生产构建 | 通过 |
| 初见自评 UI 桌面视口 | 1280×900 通过 |
| 初见自评 UI 手机视口 | 390×844 通过 |
| 图片媒体路由 | 100/100 加载成功，失败 0 |
| SVG 文件 | 100 个，100 个不同 SHA-256，全部 XML 合法，无 text 节点 |
| 词库重建保护 | 重建前后 001.svg SHA-256 一致 |
| git diff --check | 通过，仅有 LF/CRLF 提示，无空白错误 |

初见自评浏览器验证还确认：
- “认识 / 记错了”能持久化；
- 记错词在对应测验批次中优先；
- 自评不会错误修改 FSRS 客观评分；
- 桌面和手机视口的按钮都在可见区域内。

## 4. 当前应用入口

- 本机生产预览：http://localhost:5201
- 本机开发服务器：http://localhost:5188
- 100 张图联系表：.local/redbook-2027/scene-contact-sheet.png
- 私有词库样板：.local/redbook-2027/words.sample-100.json
- 私有场景设计：.local/redbook-2027/scene-design.json
- 生成后的场景清单：.local/redbook-2027/scene-manifest.json
- 场景图：.local/redbook-2027/images/001.svg 至 100.svg

如果 PowerShell 中 npm 命令被 ExecutionPolicy 拦截，使用 npm.cmd，不要修改系统执行策略。

## 5. 真实完成度与限制

### 已证明

- 100 个词各自有一张唯一 SVG。
- 每张 SVG 有三层语义构图并且不泄露英文词头。
- 100 个图片路由在生产预览中可加载。
- 词库重建不会覆盖场景图。
- 样板的英美音频、例句、词源定位与自评交互均有测试覆盖。

### 尚未证明

- 图片是否能让用户在 2–3 秒内想起正确义项。
- 多义词是否足够区分不同义项。
- 抽象词的视觉隐喻是否准确、是否容易误解。
- 图片能否改善延迟回忆，而不只是让页面更好看。

因此，本轮完成的是“100 张场景图生成和技术集成”，不是“100 张图已被用户认定为记忆有效”。不要把自动化测试结果夸大成学习效果证据。

## 6. 下一步建议

1. 先让用户试用 100 词样板，不立即扩展 6,529 张图片。
2. 按词条记录三类反馈：一眼能懂、看图仍不清楚、图意可能误导。
3. 优先检查抽象词、多义词、动作词和画面主体不明显的词。
4. 对问题图定点重绘；通过样板验收后再建立 100–200 词一批的全量生产流程。
5. 后续可给每个词增加一条中文场景记忆线索，但看图回忆题不能把英文答案泄露在提示中。
6. 先审查当前 Git 工作区，再决定提交。不要 reset、clean、覆盖用户此前的未提交修改，也不要把 .local/ 推到 GitHub。

## 7. 下一位执行者的起点

先读本文件，再读：
- README.md
- docs/feasibility-and-roadmap.md
- docs/WORDLIST_AUDIT.md
- docs/pipeline.md

随后打开 http://localhost:5201，实际试用 100 词样板。下一轮最有价值的工作是图片语义审核与定点改图，不是继续增加按钮或提前导入全量图片。
