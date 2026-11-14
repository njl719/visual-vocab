# Visual Vocab · 项目总览

更新时间：2026-11-14（+08）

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
| AppDeploy 应用 | `https://app-khmhom.v2.appdeploy.ai/` |
| 线上快照 | `v10 / 1794311245129` |
| 游客 | 100 词样板 |
| 登录用户 | 通过 `/api/join` 现有名额检查后加载 6,529 词 |
| 完整词库 API | manifest + 27 个分块；每块最多 250 词 |
| 登录名额 | 当前配置上限 30；不代表获得了第三方内容再分发许可 |
| Android | `com.njl.visualvocab`，`1.0.0`；APK 签名、对齐、下载回读和 SHA-256 已核验 |
| 端到端未完成 | Android 真机安装；双设备真实登录后的进度同步/恢复 |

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

### 4.3 图片审核状态

截至 2026-11-10 的项目交接记录：

- 100 张样板插画已作为当前基础资源。
- 636 张 GitHub 来源图片通过语义审核。
- 因此当前可用插图共 736 张。
- 其他候选仍分布在 pending、HOLD、unmatched 等状态；不能将下载成功、文件存在或哈希唯一等同于语义 QA 通过。
- Batch56 已完成交接；下一批从 Batch57（书内顺序 5601–5700）开始，必须先做来源/许可/语义预检。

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
```

Redbook 本机预览依赖 `.local/redbook-2027/app-catalog-6529.json` 和相应本地媒体。干净克隆没有这些私有数据，不能独立启动完整 Redbook 学习路径。`npm run check:redbook-schema` 和 Python 场景/扩充测试也可能依赖本机私有样板与审核文件。

部署细节见 [deployment.md](deployment.md)。内容构建细节见 [pipeline.md](pipeline.md)。

## 7. 许可与发布原则

- 应用代码：MIT，见 [LICENSE](../LICENSE)。
- Word Atlas 内容：按 [CONTENT_LICENSE.md](../CONTENT_LICENSE.md) 所述 CC BY 4.0 范围提供；第三方素材另见 [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md)。
- Redbook/APKG 衍生内容：当前没有覆盖再分发的书面授权证据。原始数据、完整派生目录及源媒体不得进入 GitHub，也不得借助公开静态资源或邀请新账号扩大分发。
- AppDeploy 登录配置、API 凭据、签名密钥和本地学习数据不得提交。
- 当前 GitHub 目标仓库为 `njl719/visual-vocab` 私有仓库；本项目 `upstream` 只保留为原 Word Atlas 参考，不向上游推送。

## 8. 项目接续

- 最新可信状态：[handoff](handoffs/HANDOFF_LATEST.md)
- 操作记录：[activity log](handoffs/ACTIVITY_LOG.md)
- 最近交付：[2026-11-10 handoff 95](handoffs/2026-11-10-95-final-android-delivery-and-qa.md)
- 完整词库与权利门禁：[handoff 94](handoffs/2026-11-10-94-appdeploy-full-catalog-login-and-release-audit.md)
