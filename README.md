# 词光 · Visual Vocab

![词光 Visual Vocab · 2027 考研英语 6,529 词视觉词汇书](docs/assets/banner.jpg)

**把单词放进画面里：看见、听见、主动回忆，再用间隔复习真正记住。**

[在线应用（公开免登录）](https://njl719.github.io/visual-vocab/) · [Android APK v1.1.0](https://github.com/njl719/visual-vocab/releases/latest) · [英文说明](README.en.md) · [项目总览](docs/PROJECT_OVERVIEW.md)

> GitHub 公开仓库 [`njl719/visual-vocab`](https://github.com/njl719/visual-vocab) 的 `main` 分支仅保存应用源码、开放数据、脚本测试与文档（不含 `.local/`、`public/redbook/`、`appdeploy.auth-login.json` 或签名密钥）；在线公开网页通过 GitHub Pages（`gh-pages` 分支）向所有访问者免费开放完整 **6,529 词**全配图与英美发音体验。

## 当前产品状态

- **公开在线网站**：<https://njl719.github.io/visual-vocab/>（无需登录、不限人数，打开即学全部 **6,529 词**）。
- **全量图文音覆盖**：**6,529 / 6,529** 词全部配图（`100` 样板包 WebP + `3,737` CC BY 4.0 Word Atlas WebP + `2,692` 自研与策展 512×512 WebP；按来源合计 `3,788` 张 Word Atlas + `196` 张开放许可实景摄影 + `2,545` 张项目原创视觉图）、**6,529 / 6,529** 词英美发音（`4,879` Word Atlas + `1,650` 本地补充）、**13,058** 条双语例句、100% 搭配/助记/考点注释与 280 组易混词对比卡。
- **高效刷词体验**：默认开启免拼写高频刷词模式（可选开启拼写）、图书馆静音模式、考研倒计时配速、必考词优先出词、4 层瞬时图片缓存与 FSRS-6 间隔复习。
- **Android App (TWA)**：`public/resources/VisualVocab-1.1.0.apk`（包名 `com.njl.visualvocab`，`versionCode 2`，`versionName 1.1.0`，SHA-256 `2803035861a6d2175e788b409925a4c5d3304d7f5abcc50b6d54cc005d7091d6`），已配齐 `https://njl719.github.io/.well-known/assetlinks.json` 全屏验证，支持从旧版 `1.0.0` 无缝覆盖升级。
- **本地优先存储**：学习记录默认保存在本地浏览器与 IndexedDB，可随时导出/导入 JSON 备份。

## 核心功能

- 每日新词与到期复习；使用 `ts-fsrs`（FSRS-6）安排记忆复习。
- 多种主动回忆题型：选义、看图补句、看图回忆、听音辨词和拼写。
- 英式/美式发音、例句朗读、词族与近反义关系。
- 首答正确率与复习记录；答错后的补练不重复计分。
- 本地优先保存学习进度，支持 JSON 备份导出/导入；登录后可使用云端同步。
- PWA 离线缓存、响应式桌面/手机界面，以及 Android Trusted Web Activity（TWA）包装。
- 图片质量反馈和本地 QA 审核工具；待审核、HOLD 或未匹配图片不会被当作已批准资源。

## 数据集与授权

### 开放 Word Atlas 数据

仓库包含上游 Word Atlas 开放数据：7,298 个词条、14,596 条例句、7,298 张插画，以及英音/美音/例句朗读资源。运行 `npm run check:atlas` 可核对实际文件覆盖和引用完整性。

- 应用代码：MIT，见 [LICENSE](LICENSE)。
- 开放词库文本、插画和录音：按 [CONTENT_LICENSE.md](CONTENT_LICENSE.md) 所述 CC BY 4.0 范围提供；具体第三方素材请同时查看 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- 上游项目：[`designfuchen/word-atlas`](https://github.com/designfuchen/word-atlas)。本项目保留上游署名和许可，不代表上游作者为本项目背书。

### 作者自编 6,529 词学习词库与静态公开站

作者自主整理的 6,529 词学习目录、自研配图管线与补充音频保存在本机 `.local/`（不纳入 `main` 源码分支，`.local/`、`public/redbook/`、`appdeploy.auth-login.json` 与签名私钥均在 `.gitignore` 中排除），并通过 `npm run build:public-site` 打包至独立 `gh-pages` 分支以公开托管在线学习站点。

## 技术栈

React 19 · TypeScript · Vite 6 · Node.js · `ts-fsrs` · IndexedDB · AppDeploy Auth/API · Python 内容审计工具。

## 开发与验证

需要 Node.js 20+（项目当前在 Node.js 22 环境验证）和 npm。

```bash
npm ci
npm test
npm run build
npm run check:atlas
```

本机 Redbook 开发预览需要用户已合法取得的私有数据文件：`.local/redbook-2027/app-catalog-6529.json`。该文件不会提交到仓库。缺少私有数据时，干净克隆可以安装依赖、运行单元测试、构建前端和检查开放 Atlas 数据，但不能独立启动完整 Redbook 学习路径。

以下命令依赖本机私有样板/审核资产，不属于干净克隆的通用验收：

```bash
npm run dev
npm run check:redbook-schema
python -m unittest discover -s tests -v
```

运行环境、私有数据准备和部署边界见 [部署说明](docs/deployment.md) 与 [项目总览](docs/PROJECT_OVERVIEW.md)。

## 项目结构

| 路径 | 内容 |
| --- | --- |
| `src/` | React 页面、学习状态、词库加载、云同步与 UI |
| `public/atlas/` | 开放 Word Atlas 网页数据与媒体 |
| `data/` | 开放词库 JSON/CSV 与 Redbook Schema 模板 |
| `scripts/` | 数据构建、校验、视觉扩充和 QA 工具 |
| `tests/` | TypeScript 与 Python 自动化测试 |
| `docs/` | 数据格式、学习模型、流水线、权利审计与部署文档 |
| `docs/handoffs/` | 历史阶段交接、最新可信状态和活动日志 |
| `.local/` | 本机私有数据与中间产物；不进入 Git |

## 项目入口

- [START_HERE.md](START_HERE.md)：快速恢复项目状态与常用操作。
- [docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md)：产品架构、数据流和当前边界。
- [docs/handoffs/HANDOFF_LATEST.md](docs/handoffs/HANDOFF_LATEST.md)：最新可信交接。
- [docs/handoffs/ACTIVITY_LOG.md](docs/handoffs/ACTIVITY_LOG.md)：本机项目操作记录。
- [docs/WORDLIST_AUDIT.md](docs/WORDLIST_AUDIT.md)：Redbook 来源、字段和权利边界审计。

---

本项目基于 Word Atlas 的开源基础持续演进。感谢上游作者及所有内容贡献者；署名和第三方许可见仓库中的授权文件。