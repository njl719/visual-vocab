# 词光 · Visual Vocab

**把单词放进画面里：看见、听见、主动回忆，再用间隔复习真正记住。**

[在线应用](https://app-khmhom.v2.appdeploy.ai/) · [Android APK](public/resources/VisualVocab-1.0.0.apk) · [英文说明](README.en.md) · [项目总览](docs/PROJECT_OVERVIEW.md)

> GitHub 仓库 [`njl719/visual-vocab`](https://github.com/njl719/visual-vocab) 已创建为私有仓库。仓库仅保存应用源码、开放数据、工具和项目文档；**不包含** Redbook 原始 APKG、完整 6,529 词派生数据、源例句/音频、私有生成资产或个人学习记录。

## 当前产品状态

- **线上应用**：<https://app-khmhom.v2.appdeploy.ai/>，AppDeploy 当前快照记录为 `v10 / 1794311245129`。
- **游客体验**：100 词样板。
- **完整词库**：登录后通过现有账号名额检查，再由受保护 API 分 27 块加载，每块最多 250 词，共 6,529 词。未登录或未取得名额时回到 100 词体验版。
- **用户验收**：2026-11-10 的用户截图确认登录首页显示 6,529 词。跨设备同步端到端验收及 Android 真机安装仍未完成。
- **Android**：`public/resources/VisualVocab-1.0.0.apk`，包名 `com.njl.visualvocab`，版本 `1.0.0`。APK 已完成签名、对齐、下载回读和 SHA-256 核验；真机安装未验证。
- **内容权利边界**：Redbook/APKG 衍生内容尚无覆盖再分发的书面许可。不得将完整词库上传 GitHub、公开静态托管或扩大账号分发范围。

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

### 私有 Redbook 数据

完整 6,529 词目录、原始 APKG、源例句/音频、个人生成的场景设计和审核资产保存在本机 `.local/` 或受保护的 AppDeploy 后端，不随 Git 发布。`.local/`、`public/redbook/` 和 AppDeploy 登录配置均在 `.gitignore` 中排除。MIT 代码许可不自动授予书籍内容或第三方卡包的再分发权。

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