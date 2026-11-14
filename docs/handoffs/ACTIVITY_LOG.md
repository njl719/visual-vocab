# Visual Vocab · 活动日志

## 2026-11-14（+08）

### 01 · 连接与规则核验
- 工具：Desktop Commander `a` 的 `get_config`、`read_multiple_files`。
- 机器确认：`LAPTOP-SD9M89R4`；用户目录 `C:\Users\南金林`。
- 读取 `C:\Users\南金林\.codex\skills\desktop-commander-handoff\SKILL.md` 与全局 `handoffs\INDEX.md`。
- 结果：PASS。按本机 Skill 执行；没有把本地 Skill 描述为 ChatGPT 自动加载。

### 02 · 项目现场与历史状态审计
- 工具：`list_directory`、`read_file`、`read_multiple_files`、只读 Git 命令。
- 项目：`C:\Users\南金林\Desktop\Visual Vocab`；分支 `visual-vocab`；HEAD `81d71bba`。
- 远端仅有 `upstream=https://github.com/designfuchen/word-atlas.git`；未配置 `origin`。
- 发现 13 个已修改跟踪文件、64 个未跟踪文件（含 60 余份历史 handoff、Android 交付文件和全量词库构建脚本）。
- 结果：PASS。未 reset、clean、stage、commit 或 push；所有原有改动保持不动。

### 03 · GitHub 账号与发布目标核验
- 工具：GitHub connector `list_repositories`、本机 `gh api user`、`gh repo view`。
- 本机 GitHub CLI 身份：`njl719`。
- 账号现有仓库列表中没有 Visual Vocab；`gh repo view njl719/visual-vocab` 返回仓库不存在。
- 结果：PASS。拟创建独立私有仓库 `njl719/visual-vocab`；原 `upstream` 不作为发布目标。

### 04 · 数据权利与敏感文件边界
- 证据：`.gitignore`、`docs/WORDLIST_AUDIT.md`、项目交接 89、91、93、94、95。
- `.local/`、`public/redbook/`、`appdeploy.auth-login.json`、`output/`、`dist/`、`node_modules/` 已被忽略；APK 和 Android `assetlinks.json` 当前未跟踪，可作为正式交付文件单独纳入。
- Redbook/APKG 衍生数据没有书面再分发许可；完整词库、APKG、源例句/音频和私有生成资产不得进入 GitHub。
- 结果：PASS。目标仓库默认设为 private；发布前继续做敏感内容扫描。

### 05 · 基线验证
- `npm.cmd test`：43/43 PASS。
- `python -m unittest discover -s tests -v`：65 项运行，0 失败，14 项因视觉设计已重生成而按测试中的显式原因跳过。
- 首次通过 PowerShell `npm` 命令时命中执行策略，改用 `npm.cmd`；第一次 `npm run build` 未取得最终输出，不能据此声称构建通过，需复跑确认。

### 06 · 文档整理与 GitHub 发布
- 状态：进行中；完成后追加真实文件变更、命令退出码、提交 SHA 和远端验证结果。

### 07 · README 与项目入口重构
- 修改：`README.md`、`README.en.md`、`START_HERE.md`、`docs/PROJECT_OVERVIEW.md`、`docs/deployment.md`。
- 结果：统一产品/架构/数据边界；明确 100 词游客体验与受保护 6,529 词登录路径；标注 736 张当前可用插图；纠正 GitHub Pages workflow 不存在、干净克隆不含 Redbook 私有数据、Android 真机验收未完成等状态。
- 保留 `docs/handoffs/` 中已有 01–95 历史报告，新增 `HANDOFF_LATEST.md` 与本活动日志。

### 08 · 仓库链接与应用元数据
- 修改：`src/config.ts` 指向 `https://github.com/njl719/visual-vocab`；`index.html` 与 `public/manifest.webmanifest` 更新为游客/授权登录两级词库描述；`src/App.tsx` 页脚移除当前私有仓库不适用的“免费开源”表述。
- 结果：PASS（文本写入成功）；需在最终构建和链接检查中复核。

### 09 · 内容许可与敏感文件保护
- 修改：`CONTENT_LICENSE.md`、`THIRD_PARTY_NOTICES.md`、`.gitignore`。
- 修正 prior wording：明确项目私有本机构建确实使用用户提供的 Redbook 源资料生成私有目录，但被审查的第三方仓库 MIT 许可不授予 Redbook 内容权利；Git 仓库不包含 APKG 或完整派生目录。
- 收窄 CC BY 4.0 的明确文件范围，避免把 `data/redbook-2027/` Schema/模板误写成上游词库内容。
- `.gitignore` 新增 `*.keystore`、`*.jks`、`*.p12`、`*.pfx`，APK 本身仍可按正式交付文件单独纳入。

### 10 · 用户要求先读取文件；恢复现场与 PUBLIC_MANIFEST 审计
- 本轮恢复先读取：`C:\Users\南金林\.codex\skills\desktop-commander-handoff\SKILL.md`（126 行）、全局 `INDEX.md`、项目 `HANDOFF_LATEST.md`、`ACTIVITY_LOG.md`。
- 进一步读取项目 handoff 95（Android 最终交付）与 93（AppDeploy v10 / 权利门禁）；handoff 94 的读取调用因 Desktop Commander MCP 初始化错误未成功。
- Git 现场：分支 `visual-vocab`；HEAD `81d71bba`；当前远端仅 `upstream=https://github.com/designfuchen/word-atlas.git`；工作树为 21 个已修改跟踪文件和 73 个未跟踪路径。未执行 stage、commit、push、reset 或 clean。
- `PUBLIC_MANIFEST.json` 在工作目录缺失，但 HEAD 中有 blob `76f488ef5b8d834ecfcc6573dee8555525e0b403`，5,335,982 bytes，index 标记 `S`（skip-worktree）。通过 `git cat-file blob HEAD:PUBLIC_MANIFEST.json` 提取到仅限本机 `.local/PUBLIC_MANIFEST.git-object.inspect.json` 并完整解析。
- 文件结构：`files=37,725`、`bytes=712,181,554`；每项只有 `path`、`bytes`、`sha256`，属于文件清单，不包含列举文件的实际内容。
- 全文件路径扫描：`redbook|red-book|红宝书` 0；`.apkg|.colpkg|.sqlite|.db` 0；`.local|private|internal|redbook` 目录 0；`.env|.pem|.p12|.jks|.keystore|.pfx` 0。`password/private/secret/token/auth/profile/attempt` 命中项对应 `public/atlas/audio/.../*.mp3` 的普通词汇发音文件（已逐项抽读 password.mp3、private.mp3、secret.mp3、token.mp3、profile.mp3、attempt.mp3），不是凭据或个人学习数据。
- 大文件扫描未发现单个条目达到 50 MB 或 100 MB；manifest 聚合总量约 712 MB。总仓库体积与实际 push 时间仍需独立核验。
- 临时提取文件位于 `.local/`（已忽略），不会纳入提交。
- 结果：PUBLIC_MANIFEST 初步审计 PASS（它是 Word Atlas 公共文件路径/哈希清单，不是 Redbook 词库）；Git 历史仍需完整发布安全审计，不能仅凭此 manifest 宣告整个仓库安全。

### 11 · Git 历史路径审计与发布体量
- `git rev-list --all`：49 commits；`git rev-list --objects --all`：38,160 个带路径对象；HEAD 跟踪文件 37,882 个。
- 历史路径扫描：Redbook 命中仅为 `data/redbook-2027/` 下 README、schema、source-manifest-template、wordlist-template，以及审计/抽取/校验脚本和测试；无原始 APKG/Colpkg、无 `.sqlite`/`.db`、无归档备份、无 `.env`/证书/keystore/签名文件路径。
- `secret/token` 类路径命中均为 Word Atlas 的普通词条媒体文件（如 `secret.mp3`、`token.mp3`、对应插画），不是密钥文件。
- Git pack 总体积约 656.95 MiB；`PUBLIC_MANIFEST` 声明的开放文件总量约 712.18 MB。历史清单中未发现单个文件超过 50 MB / 100 MB 的记录；实际 push 仍需按远端响应确认。
- 另启动了对 Git 历史所有文本 blob 的高置信度凭据模式扫描，进程 PID 44608；本次工具连接在读取结果时再次返回 MCP 未初始化，扫描结果尚未取得，不能标记完成。恢复后先读取 PID 44608 输出或确认进程状态，再继续。

### 12 · 发布前最终验证与元数据修正
- 修正中英文 README：目标 `njl719/visual-vocab` 尚未创建，表述改为“计划创建为私有仓库”，不再提前宣称仓库已存在。
- `package.json` 更新项目 description、homepage 与 repository URL；保留 `private: true`，防止误发布到 npm。
- 当前工作树文本扫描：365 个文本文件，0 个高置信度凭据命中；6 个缺失/skip-worktree 文件未扫描（均不是可见工作区普通文件）。
- Git 历史路径审计：49 commits、38,160 个带路径对象；仅存在 Redbook schema/空白模板和构建/审计脚本，没有 APKG、完整目录、SQLite/DB、归档、私有目录或签名文件路径。
- Git 历史文本 blob 凭据扫描：385 个唯一文本 blob，0 命中；使用 `GIT_NO_LAZY_FETCH=1` 避免缺失 promisor blob 导致等待。
- Markdown 相对链接：5 个入口文档共 51 个链接，0 broken；`package.json`、`public/manifest.webmanifest`、`tsconfig.json` JSON 解析通过。
- 最终验证：`npm.cmd test` 43/43 PASS；`npm.cmd run build` PASS（Vite 1,629 modules）；`npm.cmd run check:atlas` PASS（7,298 words / 14,596 examples / 7,298 illustrations / UK+US+sentence audio 7,298 each / 1,011 IELTS sentence audio / 0 errors / 24 warnings）；`npm.cmd run check:redbook-schema` PASS（100 sample entries）；Python unittest 65 run / 0 fail / 14 explicit skips；`git diff --check` exit 0。
- `public/redbook/catalog.json` 存在于本机但 `git ls-files` 不跟踪且由 `.gitignore` 忽略；`.local/` 与 `appdeploy.auth-login.json` 同样未跟踪。APK 964,938 bytes，assetlinks 340 bytes。
- `PUBLIC_MANIFEST.json` 是旧 Word Atlas 路径/哈希快照：与 HEAD 对比仅 2 条旧 workflow 路径已不存在，HEAD 新增 159 条路径；不把它当作当前全仓库 manifest，也不擅自清除 skip-worktree。

### 14 · GitHub 私有仓库创建与暂存区审计
- 重新核验 GitHub CLI：`login=njl719`、ID `257668861`；目标仓库创建前不存在。
- 创建 `https://github.com/njl719/visual-vocab`，GitHub 回报 `isPrivate=true`；设置仓库描述为视觉词汇、主动回忆、发音与 FSRS。
- 添加 `origin=https://github.com/njl719/visual-vocab.git`，保留 `upstream=https://github.com/designfuchen/word-atlas.git`。
- 仅在当前项目 local Git config 设置 author email `257668861+njl719@users.noreply.github.com`；保留 `user.name=南金林`，未修改全局配置。
- `git add -A` 暂存 88 个文件（6,219 insertions / 355 deletions），包括源码、许可/说明、01–95 历史 handoffs、最新交接/活动日志、APK 与 assetlinks。
- staged path gate PASS：无 `.local/`、`public/redbook/`、APKG/Colpkg、SQLite/DB、AppDeploy auth、`.env` 或签名密钥路径。
- 非 handoff staged diff check PASS。完整 `git diff --cached --check` 仅报告历史 handoff 原有 Markdown 硬换行空格与两个旧 EOF 空行；为保留历史记录原貌，不改写这些档案。
- 当前仍未 commit/push；提交前需要再核对 88 个 staged files 和 HEAD handoff 的最终状态。

### 15 · 完整历史补齐与 GitHub 首次发布成功
- 首次 push / `--no-thin` 重试均因本机浅克隆边界失败。诊断确认 `.git/shallow` 仅含 `19a9bd889d2f642fef1d8d0eef85a3f35e1a66ff`，其父提交 `426764734f43928a8518cc61551923ddc5bf9e01` 缺失；原仓库同时配置 `remote.upstream.promisor=true`、`partialclonefilter=blob:none`。
- 执行 `git fetch --unshallow --filter=blob:limit=100000000 upstream main`，补齐上游历史和所需 blob；浅克隆状态变为 false，`git rev-list --objects --all --missing=print` 无 missing markers。上游 main ref 因远端强制更新从 `19a9bd88` 更新至 `0f1bae41`；本地 `visual-vocab` 未 merge/rebase 到新上游，项目提交与工作树内容未改写。
- 最终 `git push --no-thin -u origin visual-vocab:main` 成功，运行约 142.69 秒。GitHub `refs/heads/main` 指向 `2e0225472240ee0d200cdcba580fd6c31f3fe989`，与本地 HEAD 一致；无 force push。
- GitHub API 远端审计：`private=true`、default branch `main`、recursive tree `truncated=false`、37,986 entries、敏感路径命中 0；README、README.en、START_HERE、PROJECT_OVERVIEW、deployment、handoff、package.json、src/config、PWA manifest、assetlinks、APK 和 full-catalog builder 均存在。
- 远端 APK 964,938 bytes，Git blob SHA 与本地相同 `0c4695ed42d0b839e7d16447479156e2dd0248a2`；远端 assetlinks 339 bytes，Git blob SHA 与本地相同 `1cb8fd5de802ddb404c390bb9a431abb99991a18`。
- GitHub connector 成功回读 README、package.json、HANDOFF_LATEST、`.gitignore`；本地 `git status` 干净，分支 `visual-vocab...origin/main` 无 ahead/behind。
- 结论：首轮项目发布已完成；本条最终发布记录与更新后的 HANDOFF_LATEST 将随发布后续记录提交一并同步到 GitHub。后续产品事项为 Android 真机安装、双设备同步、Batch57 图片审核和 Redbook 内容权利边界维护。
