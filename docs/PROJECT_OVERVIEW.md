# Visual Vocab · 项目总览

更新时间：2026-12-07（+08）

## 1. 产品定位

Visual Vocab（词光）是一套以视觉场景、音频和主动回忆为核心的词汇学习应用。当前产品面向 2027 版考研英语 Redbook 学习；底层应用与开放数据继承自 Word Atlas，保留其词条图鉴、学习会话、FSRS 复习和响应式 UI 基础。

核心设计原则：

- 先用图像、发音、释义和例句建立多通道词汇表征。
- 通过选义、看图补句、看图回忆、听音辨词和拼写进行主动提取。
- 只用首次客观作答更新 FSRS 和正确率；补练不重复计分。
- 本地优先保存学习记录；云同步作为可选能力，不应取代本地备份。
- 只有经过语义审核的图片才能进入正式学习路径；结构校验通过不等于语义正确。

## 2. 当前产品与发布状态

| 项目 | 当前状态 |
| --- | --- |
| 公开在线网站 | `https://njl719.github.io/visual-vocab/`（GitHub Pages，`gh-pages` 分支，免登录公开） |
| 公开词库与媒体 | 6,529 词完整开放 · 6,529/6,529 配图（100%）· 6,529/6,529 英美发音（100%）· 13,058 双语例句 |
| 静态分块机制 | `public-catalog/manifest.json` + 27 个分块（每块 250 词），IndexedDB 自动缓存 + `catalogHash` 变更校验 |
| Android APK | `com.njl.visualvocab`，`1.1.0` (`versionCode 2`)，SHA-256 `2803035861a6d2175e788b409925a4c5d3304d7f5abcc50b6d54cc005d7091d6` |
| TWA 域名验证 | `https://njl719.github.io/.well-known/assetlinks.json`（托管于 `njl719/njl719.github.io`） |
| GitHub 源码仓库 | `https://github.com/njl719/visual-vocab`（Public，`main` 分支保持纯净源码） |

2026-11-10 用户截图确认登录首页显示 6,529 词。该截图支持完整词库加载已成功，不等同于跨设备同步、所有登录提供方或 Android 真机安装均已验收。

## 3. 运行时架构

### 3.1 启动与词库选择

入口为 `src/App.tsx`：

1. 初始化离线 Worker。
2. 生产环境读取当前登录用户；开发环境走本机数据路径。
3. 调用 `loadFullRedbookAtlas()`。
4. 生产环境未登录或未通过现有名额门槛时，回退到 100 词样板 `loadPrivateAtlas()`。
5. 登录且通过门槛时，调用受保护的 AppDeploy API 获取完整目录。
6. 使用稳定 dataset ID 保持既有 FSRS 卡片与学习进度连续。

`loadOpenAtlas()` 保留开放 Word Atlas 数据加载能力；当前主应用启动路径以 Redbook 私有词库为主，不应把它误写成干净克隆开箱即用的默认数据源。

### 3.2 完整词库加载

实现位于 `src/atlas/data.ts`：

- 登录后先执行 `POST /api/join`，验证现有账号名额；只有通过后才读取本机 IndexedDB 缓存或远端目录。
- `GET /api/vocab/catalog` 返回目录 manifest。
- `GET /api/vocab/catalog/:chunk` 读取分块；客户端按最多 5 个并发请求分批拉取。
- 客户端校验 schema、数据集 ID、6,529 条数量、稳定 ID 唯一性和 `bookOrder` 连续性。
- 成功后缓存到 IndexedDB；下次加载仍先重新执行授权门槛检查，缓存不能绕过当前授权。

本机开发通过 Vite middleware 将 `/local/redbook/full-catalog.json` 映射到 `.local/redbook-2027/app-catalog-6529.json`。该数据文件不进入 Git。

### 3.3 学习与状态

- FSRS：`ts-fsrs` / FSRS-6，默认目标记忆率 90%。
- 题型：选义、看图补句、看图回忆、听音辨词、拼写。
- 首答计入记忆评分和正确率；错题补练不改变首次正确率。
- 学习记录支持 JSON 导入/导出；本地记录始终保留。
- 登录后可调用 AppDeploy 云同步；实际双设备合并仍需真实设备验收。

细节见 [learning-model.md](learning-model.md)。

## 4. 内容与视觉资产

### 4.1 仓库内开放数据

仓库保留 Word Atlas 开放数据：7,298 个词条、14,596 条例句、7,298 张插画，以及英音、美音和例句音频。以 `npm run check:atlas` 的实际输出为准。

### 4.2 Redbook 私有数据

以下内容不属于 GitHub 发布范围：

- 原始 Redbook APKG、扫描/购买资料及第三方卡包。
- 完整 6,529 词目录及其源词义、源例句、源音频和映射。
- `.local/redbook-2027/` 下的私有词库、媒体和构建中间产物。
- `.local/visual-expansion/` 下的逐词设计、扩充批次、候选图片、联系表、审核账本和 QA 报告。
- 个人学习进度、账号信息、AppDeploy 登录配置和签名私钥。

`.local/`、`public/redbook/`、`appdeploy.auth-login.json` 等已由 `.gitignore` 排除。提交前仍必须审查 `git status` 和暂存区，不能仅依赖忽略规则。

### 4.3 视觉与音频语义工程状态

截至 `2026-12-02`，全部视觉准入、多风格策略、三评委盲审、音频绑定与发布边界规则已升级并收口至权威规范 **[SEMANTIC_ENGINEERING_SPEC.md](SEMANTIC_ENGINEERING_SPEC.md)（v2.2）**（自动化门禁：`npm.cmd run check:semantic-spec`）：

- **100 词样板包（`vocab-media.zip`）与样板内容清洗**：已全面升级为 **100/100 张 512×512 WebP**（`59` Word Atlas + `41` custom gouache，`0` 张遗留 SVG，`9.8–77.2 KB`，DEV 下 `cache: "no-cache"`）与 200 个 UK/US 实录 MP3；全部 100 词样板已清除旧版调试 `hint`、`➫` 路径符与异常中英文空格，并补齐「日常 + 考试语境」双例句、红宝书完整多义项/逐义项词性及搭配/词族/近反义/助记/考点笔记；样板例句 `audioEx`/`audioEx2` 仍严格置空以避免跨源错播。
- **6,529 词全量目录语义账本与 100.0% 配图达标**：由 `scripts/build_semantic_visual_ledger.mjs` 构建可审计晋级账本（保留全部 636 条 v10 人工通过、严格锁定全部 `97` 条 v10 `manual_hold` 禁止从 Word Atlas 重新激活、拦截反义词缀与假朋友），全量已审配图覆盖达 **`6,529 / 6,529`（100.0%，`excludedTotal = 0`）**——其中 `100` 样板 WebP + `4,423` CC BY 4.0 Word Atlas WebP + **`2,006`** DEV 归一化本地 `512×512` WebP（均 $\le 150\text{ KB}$，全数通过四维原生 512px 视觉 QA 与 G8 溯源：`240` `best-of-5`、**`1,744`** `jury-5-to-critique-gen`）；全库 **`6,529`** 张生效插画 SHA-256 全部唯一（`0` 缺图、`0` 重复碰撞组）。三大分册全部实现满分覆盖：**`必考词` `1,853/1,853`（100.0%）**、**`基础词` `3,669/3,669`（100.0%）**、**`超纲词` `1,007/1,007`（100.0%）**。
- **Wave 14–15 全量精修与旧图清零**：Wave 14 完成经审计的 **`47 / 47`（100.0%）** 存量弱图升级替换（`39` `基础词` + `8` `超纲词`）；Wave 15 进一步清零最后 **`4 / 4`** 张遗留 `firefly-v44` 必考旧图（`legislation`、`means`、`underlie`、`despite`，均升级为满画幅 9/10 暖水粉编辑插画，全库 `firefly-v44` 降至 **`0`**）；同时保持盲测题型中 `concealWord` 零泄露词头与零文字/零水印硬约束。
- **旗舰学习内容深度、词库洁净度与音频语义保真**：全量目录已完成逐义项词性精准拆分与 `60` 条「义：」释义串行清洗——**`13,058`** 条双语例句（`6,529/6,529 = 100.0%` 均具双例句，且 `src/lib/text.ts` 支持不规则变化、英美拼写变体与斜杠词头，全库高亮/挖空 **`0` 漏配**）、`0` 条 HTML 实体词头泄露、`0` 条 `"待核"` 词性标签、`0` 缺失 UK/US 音标与零 IPA HTML 泄露；**`1,853 / 1,853` 必考词**（+23 基础样例词）通过本机私有叠加层（`.local/redbook-2027/required-enrichment-1853.json`）达成 `col`、`memoryCue`、`note` **100.0%** 覆盖（`fam` `1,770/1,853`、`syn` `1,847/1,853`、`ant` `1,601/1,853`）；`src/lib/confusables.ts` 扩充至 **280 组（560 词）**全库核验无冲突考研易混词对；DEV UK/US 发音覆盖达 **`6,529 / 6,529`（100.00%，`4,879` 公开 Word Atlas 实录 + `1,650` 本地回退）**；**`4,779`** 条 `audioEx` 与 **`868`** 条 `audioEx2` 全量通过标准化文本原子全等校验，`npm.cmd test` **86/86 PASS**，`npm.cmd run check:semantic-spec -- --strict-local` **8/8 PASS（0 违例）**，严格发布边界 `G3 PASS`（`0` `.local/` 入 Git）。DEV 环境由 `src/lib/media.ts` 与 `src/lib/audio.ts` 优先走同源 `/atlas/` 与 DEV 专用 `/local/` 路由，生产环境保持锁定 commit 的 CC BY 4.0 jsDelivr CDN 并严格忽略所有 `local*` 私有字段。
- **历史基线保留**：2026-11-10 Batch56 交接基线（736 张历史起点、coverage v10 与 `docs/handoffs/01-95*`）原样保留供审计溯源。

## 5. 仓库结构

| 路径 | 职责 |
| --- | --- |
| `src/` | React 页面、词库模型、FSRS、存储、云同步和组件 |
| `public/atlas/` | Word Atlas 开放数据与媒体 |
| `public/.well-known/assetlinks.json` | Android TWA 域名关联声明 |
| `public/resources/` | Android APK 与应用图标资源 |
| `data/` | 开放数据导出、Redbook schema/模板 |
| `scripts/` | 词库构建、校验、媒体处理和 QA 工具 |
| `tests/` | 前端与 Python 测试 |
| `docs/` | 项目说明、数据、学习模型、流水线、权利审计和部署 |
| `docs/handoffs/` | 01–95 历史阶段交接及最新状态/活动日志 |
| `.local/` | 本机私有资料和中间产物，不提交 |

## 6. 开发与验证

通用源码验证：

```bash
npm ci
npm test
npm run build
npm run check:atlas
npm run check:semantic-spec
```

Redbook 本机预览依赖 `.local/redbook-2027/app-catalog-6529.json` 和相应本地媒体。干净克隆没有这些私有数据，不能独立启动完整 Redbook 学习路径，但 `npm run check:semantic-spec` 会自动降级执行公开必检套件（G1–G4），在拥有 `.local/` 的本机工作区则自动运行全量 G1–G8 语义与权利门禁。`npm run check:redbook-schema` 和 Python 场景/扩充测试也可能依赖本机私有样板与审核文件。

部署细节见 [deployment.md](deployment.md)。内容构建细节见 [pipeline.md](pipeline.md)。语义保真与自动化门禁权威规则见 [SEMANTIC_ENGINEERING_SPEC.md](SEMANTIC_ENGINEERING_SPEC.md)。

## 7. 许可与发布原则

- 应用代码：MIT，见 [LICENSE](../LICENSE)。
- Word Atlas 内容：按 [CONTENT_LICENSE.md](../CONTENT_LICENSE.md) 所述 CC BY 4.0 范围提供；第三方素材另见 [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md)。
- Redbook/APKG 衍生内容：当前没有覆盖再分发的书面授权证据。原始数据、完整派生目录及源媒体不得进入 GitHub，也不得借助公开静态资源或邀请新账号扩大分发。
- AppDeploy 登录配置、API 凭据、签名密钥和本地学习数据不得提交。
- 当前 GitHub 仓库为公开仓库 `njl719/visual-vocab`（`main` 分支源码纯净，`gh-pages` 分支托管公开静态站点）；本项目 `upstream` 只保留为原 Word Atlas 参考，绝不向上游推送。

## 8. 项目接续

- 最新可信状态：[handoff](handoffs/HANDOFF_LATEST.md)
- 操作记录：[activity log](handoffs/ACTIVITY_LOG.md)
- 最近交付：[2026-11-10 handoff 95](handoffs/2026-11-10-95-final-android-delivery-and-qa.md)
- 完整词库与权利门禁：[handoff 94](handoffs/2026-11-10-94-appdeploy-full-catalog-login-and-release-audit.md)
