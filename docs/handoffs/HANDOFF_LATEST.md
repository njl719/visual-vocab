# Visual Vocab · 最新可信交接

- 更新时间：2026-11-14（+08）
- 机器：`LAPTOP-SD9M89R4`
- 项目根目录：`C:\Users\南金林\Desktop\Visual Vocab`
- 当前分支：`visual-vocab`
- HEAD：`81d71bba`

## 当前状态

**IN_PROGRESS — 项目文档与安全审计已完成；`njl719/visual-vocab` 私有仓库已创建并验证；88 个文件已暂存，尚未提交或推送。**

## 用户目标与授权范围

- 总结、完善并整理 Visual Vocab 项目。
- 发布到用户 `njl719` GitHub 账号下，目标独立私有仓库：`njl719/visual-vocab`。
- 保留原上游 `upstream=https://github.com/designfuchen/word-atlas.git`，绝不向上游推送。
- 原有工作树变更和历史交接必须保留；禁止 `git reset`、`git clean`、强制覆盖或删除历史。
- 发布范围：应用源码、已许可的 Word Atlas 开放数据/媒体、开发工具、文档、历史交接及已核验 Android APK / `assetlinks.json`。
- 禁止发布 Redbook 原始 APKG、完整派生 6,529 词目录、源例句/音频、私有生成资产、个人学习记录、AppDeploy 凭据和签名私钥。

## 当前产品事实

- 生产应用：<https://app-khmhom.v2.appdeploy.ai/>；AppDeploy 快照记录 `v10 / 1794311245129`。
- 游客体验：100 词样板。
- 登录完整目录：先通过现有账号名额检查（上限 30），再由受保护 API 分 27 块加载 6,529 词，每块最多 250 词。
- 2026-11-10 用户截图确认登录首页显示 6,529；双设备同步端到端验收尚未完成。
- Android：`public/resources/VisualVocab-1.0.0.apk`，包名 `com.njl.visualvocab`，版本 `1.0.0`；SHA-256 `486b6fb48efdcee699a9e3cc1f3f03bdc45b7d75b0ad37c94018391746403459`。签名、对齐、下载回读已验证；真机安装尚未验收。
- 当前可用插图：100 张样板 + 636 张通过语义审核的开放图片 = 736 张。其他 pending/HOLD/unmatched 候选不得算作已批准资源。
- Redbook/APKG 衍生内容没有覆盖再分发的书面许可。30 个账号门槛是产品访问控制，不是第三方内容授权；不得扩大分发或公开完整目录。

## 已完成工作

### 项目文档和元数据

- 重构 `README.md`、`README.en.md`、`START_HERE.md`。
- 新增 `docs/PROJECT_OVERVIEW.md`，整理产品、运行时架构、数据流、视觉资产、许可与接续入口。
- 重写 `docs/deployment.md`，区分 AppDeploy 生产发布、静态前端构建、本机私有数据和 Android TWA。
- 更新 `src/config.ts` 的仓库链接、`index.html`、`public/manifest.webmanifest` 和 `src/App.tsx` 页脚文案。
- 修正 `CONTENT_LICENSE.md` 与 `THIRD_PARTY_NOTICES.md`，明确 Word Atlas 开放内容范围和 Redbook 内容独立权利边界。
- `.gitignore` 增加 keystore/JKS/P12/PFX 排除规则。
- 保留原有 01–95 阶段交接记录。

### PUBLIC_MANIFEST 审计

- `PUBLIC_MANIFEST.json` 不在工作目录，但 HEAD 中存在 blob `76f488ef5b8d834ecfcc6573dee8555525e0b403`，大小 5,335,982 bytes，index 标记 `S`（skip-worktree）。
- 从 Git 对象库提取到被 `.local/` 忽略的临时文件 `.local/PUBLIC_MANIFEST.git-object.inspect.json` 并完整解析。
- 文件为 37,725 条路径/字节数/SHA-256 清单，声明公共文件总量 712,181,554 bytes；不含被清单列举文件的实际内容。
- 清单路径扫描未发现 Redbook/APKG/私有目录/数据库/环境文件/签名文件路径。`password/private/secret/token/auth/profile/attempt` 命中项为 `public/atlas/audio/...` 的普通词汇音频文件，不是凭据或个人记录。
- 清单扫描未发现单个文件达到 50 MB 或 100 MB；Git pack 当前约 656.95 MiB。

### Git 历史路径审计

- `git rev-list --all`：49 commits；`git rev-list --objects --all`：38,160 个带路径对象；HEAD 跟踪文件 37,882 个。
- 历史中 Redbook 路径仅为 `data/redbook-2027/` 的 README、schema、source-manifest-template、wordlist-template，以及审计/抽取/校验脚本与测试；未发现原始 APKG/Colpkg、完整词库、SQLite/DB、归档备份或本地私有目录。
- 路径扫描中的 `secret/token` 均为 Word Atlas 词条媒体文件。
- Git 历史高置信度文本凭据扫描：385 个唯一文本 blob，0 命中；首次进程 PID `44608` 因读取输出时 MCP 不稳定而终止，随后使用 `GIT_NO_LAZY_FETCH=1` 重跑并 PASS。

## 验证结果

- `npm.cmd test`：43/43 PASS（本轮复跑）。
- `npm.cmd run build`：PASS，TypeScript + Vite，1,629 modules。
- `npm.cmd run check:atlas`：PASS；7,298 words、14,596 examples、7,298 illustrations、UK/US/sentence audio 各 7,298、IELTS sentence audio 1,011；0 errors，24 个 headword-not-in-example warnings。
- `npm.cmd run check:redbook-schema`：PASS，100 条样板全部通过 schema。
- Python `unittest`：65 项运行，0 失败，14 项按既有显式 skip 原因跳过。
- `git diff --check`：退出码 0。
- 当前工作树文本扫描：365 个文本文件，0 个高置信度凭据命中。
- Git 历史文本扫描：385 个唯一文本 blob，0 个高置信度凭据命中。
- Markdown 入口文档：51 个相对链接，0 broken；`package.json`、`public/manifest.webmanifest`、`tsconfig.json` JSON 解析通过。
- 完整命令输出保存于 `.local/github-publish-validation-20261114.log`（PowerShell Unicode 编码；不可按普通 UTF-8 文本直接读取）。

## Git 现场与发布状态

- 分支：`visual-vocab`；HEAD：`81d71bba`。
- 远端：`origin=https://github.com/njl719/visual-vocab.git`；`upstream=https://github.com/designfuchen/word-atlas.git` 保留不变。
- GitHub CLI 身份：`njl719`（ID `257668861`）；`njl719/visual-vocab` 已创建，GitHub 返回 `isPrivate=true`。
- Git 提交作者配置仅修改本仓库：保留 `user.name=南金林`，`user.email=257668861+njl719@users.noreply.github.com`；未修改全局 Git 配置。
- 原始工作树 21 个已修改跟踪文件 + 67 个未跟踪路径已全部暂存，共 88 个文件；暂存统计 6,219 insertions / 355 deletions。尚未 commit/push。
- 暂存路径审计通过：无 `.local/`、`public/redbook/`、APKG/Colpkg、SQLite/DB、AppDeploy auth、`.env` 或签名私钥路径；APK（964,938 bytes）与 `assetlinks.json` 是有意纳入的公开交付文件。
- Git pack 约 656.95 MiB；推送耗时需考虑，但 PUBLIC_MANIFEST 未显示单个文件达到 GitHub 100 MB 限制风险。
- `PUBLIC_MANIFEST.json` 的 skip-worktree 标记与缺失状态未改动；它是旧 Word Atlas 路径/哈希快照。与当前 HEAD 对比：2 条旧 workflow 路径不在 HEAD，HEAD 另有 159 条后续新增路径；不应将它作为当前完整仓库清单，也不擅自重置其 index 标记。

## 未完成与风险

1. 重新暂存刚刚更新的 `docs/handoffs/HANDOFF_LATEST.md`，确认 staged 状态干净且仍为 88 个文件。
2. 对非历史归档文件再次运行 `git diff --cached --check`；历史 handoff 中原有 Markdown 硬换行空格和 EOF 空行保留，不为了清理格式改写历史记录。
3. 创建一个提交，保留现有 49-commit 历史；提交前再次核验 staged paths 和私有路径扫描。
4. 将本地 `visual-vocab` 推送到 `origin/main`；绝不向 `upstream` 推送。
5. 从 GitHub 远端核验仓库可见性、`main` 分支、提交 SHA、文件树、README、APK 与 assetlinks；确认私有 Redbook 内容仍未发布。
6. 推送完成后更新本交接、活动日志与全局 `C:\Users\南金林\.codex\handoffs\INDEX.md`，并记录最终远端 commit SHA。

## 下一步

先重新暂存更新后的 handoff 文件，核验 88 个 staged paths 与非归档文件的 diff check；随后创建提交并推送到 `origin/main`。推送后从 GitHub 远端验证私有可见性、提交 SHA 和关键文件。