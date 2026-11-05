# 2026-11-04 词光网站/PWA云同步试用版交接

## 部署身份与目标
- AppDeploy 账号：njl（nanjinlin26@gmail.com）
- Remote Desktop Commander：LAPTOP-SD9M89R4（3472118136@qq.com）
- 本地项目：C:\Users\南金林\Desktop\Visual Vocab
- 独立 AppDeploy 应用：词光 · 看图记单词
- App ID：app-khmhom
- 线上地址：https://app-khmhom.v2.appdeploy.ai/
- 最新部署版本：1793759662960
- 状态：ready
- 现有「不背数学」应用 app-dlzmxq 未修改。

## 已实现
- React/Vite 网站，桌面、手机和平板响应式布局。
- PWA manifest 与 Service Worker，可添加到手机/平板主屏幕。
- 游客模式：localStorage 本地学习进度、已掌握和收藏记录。
- AppDeploy Auth 登录；登录后调用后端成员登记与进度同步 API。
- 后端为每个用户隔离进度；成员名额采用 30 个固定槽位，后端分配，目标为第 31 个账号拒绝加入。
- 云端进度按用户、词条时间戳合并；revision 乐观并发控制；本地优先，网络失败时保留本地数据。
- 修复了一处 autosync effect 因 revision 变化导致重复 PUT 的循环：revision 改用 ref 读取，不再作为同步 effect 触发依赖。
- AppDeploy 最终 QA snapshot：frontend_errors=[]，network_errors=[]，backend errors=[]。

## 数据与版权/容量边界
- 当前线上词库读取公开的 Word Atlas 数据：7,298 词，CC BY 4.0。
- 词库 JSON、插画和音频通过公开 GitHub raw 内容地址按需加载；不是把约 634 MB 的媒体库复制进 AppDeploy。
- 本地项目中的 6,529 词红宝书扩充/私有 QA 批次没有上传到线上版本；待后续单独审查数据范围、生成安全的资源包并经授权接入。
- 当前移动端“App”是可安装 PWA，不是原生 Android APK/iOS IPA。用户先试用，收集反馈后再决定是否封装原生客户端。
- 离线保证范围：应用壳和已访问/成功缓存的词库资源可离线使用；首次未访问的图片/音频不能保证断网可用。
- 30 人是后端账号准入上限，不是并发吞吐/商业 SLA 保证；需要真实多账号测试验证数据库表初始化、并发注册、跨设备冲突与配额。

## 用户验收建议
1. 桌面浏览器打开首页，搜索 abandon，打开词卡，查看释义、插画和英音/美音。
2. 标记已掌握、收藏，刷新页面确认本地记录保留。
3. 登录一个 AppDeploy 账号，等待显示已同步。
4. 在手机/平板打开同一地址，用同一账号登录，检查学习与收藏是否一致。
5. 先在线访问几个词卡，再切断网络，确认本地状态仍可修改；恢复网络后检查同步。
6. 不要用正式重要学习数据做首次冲突测试；建议先用测试词条。
7. 发现问题时记录设备/浏览器、账号是否登录、词条、操作步骤、预期与实际、是否断网。

## 当前待验证/待做
- 首位真实用户加入时验证 AppDeploy DB 的 members/member_slots 表创建及槽位事务是否可用。
- 验证 30 人准入边界和两台设备同时编辑时的冲突合并。
- 验证 Service Worker 在目标手机浏览器上的安装提示、缓存命中和离线回退。
- 将本地 6,529 词扩充数据作为独立批次接入，严格遵守人工 QA 准入门禁；不可把 pending_human_qa 批次开放学习。
- 目前部署代码快照在 AppDeploy；本地 Git 工作树此前已有未提交 QA/同步修复，未执行 git reset/clean，未覆盖用户原始数据库或媒体资源。

## 下一轮工作顺序
1. 先由用户进行真实设备试用，优先验证登录、进度同步、移动端安装和离线。
2. 根据反馈修复核心阻断问题。
3. 再将 6,529 词私有扩充内容安全迁入云端静态资源。
4. 只有用户明确需要 APK/IPA 时，再规划原生封装；先不引入额外复杂度。

## 2026-11-04 Header login visibility fix

- Root cause: the existing AppDeploy sign-in action was only visible in the "我的" page under "账号与跨设备同步"; the persistent site header had no account/login control.
- UI change: the header now reads the existing cloud-auth state. Signed-out users see a "登录" control that calls the existing `signIn()` redirect; signed-in users see an account indicator linking to `#/me`.
- Responsive behavior: the login control remains in the header on mobile; at very narrow widths it becomes an icon-only account control to protect the navigation layout.
- Preserved: AppDeploy auth integration, `/api/join`, `/api/progress`, 30-account admission cap, cloud progress merge, local-first persistence, current 100-word public sample, and all existing learning pages.
- Local verification: `npm run build` passed with the local AppDeploy mock client; `git diff --check` passed; `tests/tests.json` parses successfully.
- AppDeploy deployment: version `1793766735523`, status `ready`; QA reported no frontend or network errors and no backend errors.
- Scope note: the visual entry and existing redirect handler are deployed. A real provider sign-in and cross-device account test still requires a user completing the login flow; this round did not trigger a redirect or use a real account.

## 2026-11-04 Google/X 登录、离线缓存与移动端互通

- AppDeploy 根配置 `appdeploy.auth-login.json` 已启用 `google`、`x`、`email` 三种方式；登录页文案和深色样式已配置。
- Playwright 实测线上登录页显示 `Continue with Google`、`Continue with X`、邮箱登录三个入口；仅验证入口可见，未代用户完成 OAuth 授权。
- Service Worker 升级到 `vv-3`。安装阶段预缓存 index、manifest、favicon、红宝书 100 词 catalog、约 6.45 MB 的媒体 ZIP 及构建后的 JS/CSS；静态词库资源采用 cache-first。
- 安全边界：Service Worker 明确绕过 `/api/`、`/__appdeploy/`、`/auth/`，不缓存账号认证或用户进度响应。
- App 启动时先注册并等待 Service Worker 控制页面，再加载 100 词 catalog 和媒体包；“我的”页增加离线缓存状态与手动缓存入口。
- 离线进度：本机 store 继续本地优先；网络恢复、页面重新可见时先拉取云端，再按现有时间戳/revision 规则合并并写回；同步过程中发生的新本地改动会排队重试。
- Playwright 线上实测：`vv-3-shell` 的 5 项核心资源全部缓存；断网后刷新仍能显示首页和词条内容；登录页三种入口可见；浏览器 pageerror 为 0。
- 本地验证：`npm run build` 通过；`git diff --check` 通过；`tests/tests.json` 与 `appdeploy.auth-login.json` 均通过 JSON 解析。
- AppDeploy 部署版本：`1793767768506`，状态 `ready`；QA frontend/network/backend errors 均为空。
- 互通方式：桌面网站和手机安装版共用同一 PWA 地址与 AppDeploy 后端；两端必须登录同一个 Google 账号或同一个 X 账号。Google 身份与 X 身份默认可能映射为不同 AppDeploy 用户，不能假设跨提供商自动合并。
- 范围限制：当前线上仅开放已核验的 100 词样板，离线包也只覆盖这 100 词及其媒体；6,529 词扩充批次仍未上线。手机端目前是可安装 PWA，不是原生 APK/IPA。
- 待真实用户验收：在电脑与手机分别完成同一提供商账号登录，验证云端进度双向恢复；再做一次离线学习、恢复网络后的真实账号同步。未替用户输入账号密码或完成 OAuth。
