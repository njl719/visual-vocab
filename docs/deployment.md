# 部署与发布 / Deployment

## 1. 构建产物

```bash
npm ci
npm run build
```

Vite 输出到 `dist/`。该目录是前端静态构建结果，不包含 AppDeploy 后端、登录凭据或私有 Redbook 数据。`dist/` 被 Git 忽略，不作为源码提交。

**不要把 GitHub Pages 或任意静态托管视为完整生产部署。** 当前应用启动依赖 AppDeploy Auth/API；完整 6,529 词通过受保护接口加载。仓库当前没有 `.github/workflows/pages.yml`，也没有已配置的 GitHub Pages 发布流水线。

## 2. 当前 AppDeploy 生产环境

- 应用地址：<https://app-khmhom.v2.appdeploy.ai/>
- 当前记录快照：`v10 / 1794311245129`（2026-11-10）。
- 游客：加载 100 词样板。
- 登录用户：先调用 `POST /api/join` 检查当前账号是否在现有 30 个名额内；通过后读取 `GET /api/vocab/catalog` manifest 和 `GET /api/vocab/catalog/:chunk` 分块接口。
- 完整目录：6,529 词，27 块，每块最多 250 词。客户端校验 schema、数据集身份、词条数量、ID 唯一性和书内顺序，并在本机 IndexedDB 缓存。
- 2026-11-10 用户截图确认登录首页显示 6,529 词；跨设备真实登录同步和 Android 真机安装尚未完成验收。

### 权利与访问门槛

Redbook/APKG 衍生内容尚无覆盖再分发的书面许可。现有 30 个账号名额门槛是产品访问控制，不是内容授权。不得邀请新账号、公开完整目录、把完整词库复制到静态资源或上传到 GitHub。后续如需扩大访问，先取得权利人的书面许可并重新审计具体字段、例句、音频和插画来源。

AppDeploy 的 backend payload、登录配置和完整目录均不存放在本仓库。`appdeploy.auth-login.json`、`.local/`、`public/redbook/` 等由 `.gitignore` 排除；不得通过临时复制或改名绕过该边界。

## 3. 本机开发

开发模式通过 Vite middleware 读取 `.local/` 私有资源。完整 Redbook 目录需要：

```text
.local/redbook-2027/app-catalog-6529.json
```

并需要本机媒体映射和音频/图片文件。数据文件必须由用户合法持有的源资料在本机生成，不应从 GitHub 拉取或提交。

```bash
npm run dev
```

默认端口 `5188`。没有 `.local` 私有数据的干净克隆可以完成依赖安装、前端单元测试、构建和开放 Atlas 数据检查，但不能启动完整 Redbook 学习流程。

## 4. Android TWA

- APK：`public/resources/VisualVocab-1.0.0.apk`
- 下载地址：<https://app-khmhom.v2.appdeploy.ai/resources/VisualVocab-1.0.0.apk>
- 包名：`com.njl.visualvocab`
- 版本：`1.0.0`
- `minSdk=24`，`targetSdk=36`
- APK SHA-256：`486b6fb48efdcee699a9e3cc1f3f03bdc45b7d75b0ad37c94018391746403459`
- Android TWA 域名关联文件：`public/.well-known/assetlinks.json`

历史交接记录确认 APK 已签名、对齐、从线上下载回读并按 SHA-256 核验；assetlinks 指纹与签名证书一致。尚未完成用户 Android 真机安装验收。签名私钥不在本仓库，严禁提交 keystore、JKS、P12 或密码。

## 5. GitHub 源码仓库

- 目标：`https://github.com/njl719/visual-vocab`（私有仓库）。
- `origin` 指向用户自己的仓库；`upstream` 保留为 `https://github.com/designfuchen/word-atlas.git`，仅用于上游对照。
- GitHub 发布只更新源码仓库，不会自动部署 AppDeploy，也不会更新线上 v10 快照。
- 仓库应包含应用代码、开放 Word Atlas 数据、工具、项目文档、历史交接及经过核验的 Android 交付文件；不得包含私有 Redbook 内容或账号凭据。

## 6. 发布前检查

```bash
git status --short --branch
git diff --check
npm test
npm run build
npm run check:atlas
```

在暂存前额外检查：

- `git ls-files --others --exclude-standard` 与 `git diff --cached --name-only`。
- `.local/`、`public/redbook/`、`appdeploy.auth-login.json`、`.env*`、`output/`、签名文件和学习备份未进入暂存区。
- `public/resources/VisualVocab-1.0.0.apk` 和 `public/.well-known/assetlinks.json` 是有意纳入的公开交付文件。
- 上游远端仍为 `upstream`；推送目标必须明确写为 `origin`。

本次 GitHub 发布不代表重新部署或重新开放 AppDeploy 完整词库。