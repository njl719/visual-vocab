# START HERE · 词光 Visual Vocab 项目入口

更新时间：2026-11-14（+08）

## 一句话状态

词光是一套面向考研英语学习的视觉词汇应用：游客体验 100 词；通过登录和既有名额检查后，线上受保护接口可加载完整 6,529 词。项目保留 Word Atlas 开放数据与学习基础，但 Redbook 原始 APKG、完整派生词库和私有生成资产不进入 Git。

## 当前可信状态

- **本机项目**：`C:\Users\南金林\Desktop\Visual Vocab`，机器 `LAPTOP-SD9M89R4`，分支 `visual-vocab`。
- **GitHub**：目标为 `njl719/visual-vocab` 私有仓库；发布前必须保留 `upstream=https://github.com/designfuchen/word-atlas.git`，只向新建的 `origin` 推送。
- **线上应用**：<https://app-khmhom.v2.appdeploy.ai/>；当前记录快照 `v10 / 1794311245129`。
- **词库访问**：游客为 100 词样板；登录后先通过现有 30 个账号名额门槛，再从受保护接口按 250 词/块、27 块加载 6,529 词。未登录或无名额时回退到样板。
- **用户验收**：2026-11-10 用户截图确认登录首页显示 6,529 词。跨设备同步的完整双设备验收仍未完成。
- **Android APK**：`public/resources/VisualVocab-1.0.0.apk`；包名 `com.njl.visualvocab`；版本 `1.0.0`；SHA-256 `486b6fb48efdcee699a9e3cc1f3f03bdc45b7d75b0ad37c94018391746403459`。签名、对齐及线上下载回读已验证；真机安装尚未验证。
- **内容权利**：Redbook/APKG 衍生内容没有覆盖再分发的书面许可。不得上传完整词库、扩大账号分发或邀请新账号。
- **图片状态**：100 张样板图 + 636 张通过语义审核的 GitHub 图片，共 736 张当前可用；其他待审、HOLD 或未匹配候选不得算作正式资源。

## 每次接续先读

1. [最新可信交接](docs/handoffs/HANDOFF_LATEST.md)
2. [活动日志](docs/handoffs/ACTIVITY_LOG.md)
3. [最近 Android 交付与 QA](docs/handoffs/2026-11-10-95-final-android-delivery-and-qa.md)
4. [完整词库登录路径与权利审计](docs/handoffs/2026-11-10-94-appdeploy-full-catalog-login-and-release-audit.md)
5. [AppDeploy v10 与权利门禁](docs/handoffs/2026-11-10-93-appdeploy-v10-full-catalog-state-and-rights-gate.md)
6. [完整 Redbook 本地目录集成](docs/handoffs/2026-11-10-91-full-redbook-local-catalog-integration.md)
7. [Batch56 验收与 Batch57 入口](docs/handoffs/2026-11-10-90-batch56-recovery-and-batch57-entry.md)

历史 01–95 阶段报告保存在 `docs/handoffs/`，不要覆盖或删除。

## 本机开发

### 环境

- Node.js 20+（当前主机 Node.js 22）
- npm
- Python 3.10+

### 通用源码验证

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run build
npm.cmd run check:atlas
```

### Redbook 本机学习预览

本机开发路径依赖未纳入 Git 的授权私有文件：`.local/redbook-2027/app-catalog-6529.json`，以及相应本地媒体映射。确认私有数据存在后运行：

```powershell
npm.cmd run dev
```

打开 `http://localhost:5188`。干净克隆不包含私有 Redbook 样板与完整目录，因此不能仅凭 `npm ci` 就启动完整 Redbook 学习流程。不得把 `.local/` 或 `public/redbook/` 复制进 Git。

### 本机私有检查

```powershell
npm.cmd run check:redbook-schema
python -m unittest discover -s tests -v
```

这两类检查依赖本机私有样板、场景图或审核资产；在没有这些文件的干净克隆中不应假定可运行。Python 测试中的 14 个历史内容断言已按明确 skip 原因跳过，不能将 skip 计作通过的语义验收。

## 目录导航

| 路径 | 用途 |
| --- | --- |
| `src/` | 应用 UI、学习流程、词库加载、云同步 |
| `public/atlas/` | 开放 Word Atlas 数据与媒体 |
| `data/` | 开放词库导出与 Redbook Schema 模板 |
| `scripts/` | 词库构建、校验、视觉扩充和 QA 工具 |
| `tests/` | TypeScript / Python 测试 |
| `docs/` | 数据格式、学习模型、内容流水线、部署和权利审计 |
| `docs/handoffs/` | 历史交接、最新可信状态与活动日志 |
| `.local/` | 私有原始资料、派生词库、场景设计、审核证据；Git 忽略 |

## 当前未完成事项

1. 在用户 Android 真机上安装 APK，验收启动、登录和离线体验。
2. 通过真实登录会话在两台设备间完成一次学习进度同步与恢复验收。
3. 继续图片来源审核：Batch56 已验收，Batch57 从 Redbook 顺序 5601–5700 开始；先按交接 90/88 做来源、许可和语义预检，不直接激活候选图。
4. 在取得书面再分发许可前，维持完整 Redbook 词库的受限访问边界。

## 许可与安全

- 应用代码遵循 [MIT](LICENSE)。
- Word Atlas 开放内容授权和署名要求见 [CONTENT_LICENSE.md](CONTENT_LICENSE.md) 与 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- Redbook APKG、完整派生词库、源例句/音频和私有图像资产不在 GitHub 发布范围内。
- 不提交 `appdeploy.auth-login.json`、`.env`、`.local/`、`output/`、签名密钥或任何令牌。
- GitHub Pages workflow 当前不存在；完整线上应用依赖 AppDeploy 受保护 API，不能把静态 `dist/` 构建等同于完整生产部署。

## 相关文档

- [项目总览](docs/PROJECT_OVERVIEW.md)
- [部署说明](docs/deployment.md)
- [学习模型](docs/learning-model.md)
- [词库格式](docs/dataset.md)
- [内容流水线](docs/pipeline.md)
- [Redbook 来源审计](docs/WORDLIST_AUDIT.md)
