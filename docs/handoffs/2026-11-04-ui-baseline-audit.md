# 2026-11-04 词光 UI Baseline 保留与部署差异审计

## 用户确认的目标
- 用户明确要求：保留第二张截图所示的完整产品状态。
- 视觉基线：原版「词光」Today 首页，包含顶部导航、每日学习旅程插画、今日单词卡、周进度、学习路线 A1-C2，以及原有完整页面/交互。
- 不允许为了接入云同步而重写或简化前端。
- 本次仅完成只读审计与验证，未修改产品源代码，未发起新的 AppDeploy 部署。

## 设备与本地项目可信状态
- 设备：LAPTOP-SD9M89R4
- 项目：C:\Users\南金林\Desktop\Visual Vocab
- Git 分支：visual-vocab
- 当前 HEAD：28f6cfc5
- 工作树存在既有已修改文件和未跟踪文件；不要执行 git reset、git clean、强制 checkout 或覆盖式回滚。
- 本地源树包含完整模块：src/pages/{Today,Atlas,Learn,Practice,Me,Onboarding,QaReview,About}.tsx、src/store、src/atlas、src/galaxy、src/ui、src/styles。
- 本地 Progress v2 结构：cards(FSRS)、bookmarks、days、typing、session、imageFeedback、mistakes；Settings 包含发音、学习目标、记忆率、主题、音效等字段。
- 本地原版自动化测试：43/43 PASS。
- 本地完整 Vite build 会尝试复制 public/atlas 下 37,575 个资源文件；本次停止了该次隔离构建，避免不必要的大规模文件复制。不是 TypeScript 编译失败证据。

## 线上 AppDeploy 当前可信状态
- App ID：app-khmhom
- AppDeploy 账号：njl
- 当前版本：1793759662960
- 当前部署仍是简化原型，不是本地完整模块化项目。
- 线上源快照只有 19 个文件；src/App.tsx 是 563 行的单文件 WordRow/WordState 实现。
- 线上进度模型只有 words/learned/bookmarked/dailyGoal/updatedAt，无法表达原项目 FSRS、学习会话、每日统计、打字练习和图片反馈。
- 版本 1793759584326 与当前版本均为简化原型；当前版本只增加 revisionRef，不能通过回滚版本恢复第二张界面。
- 线上 backend 当前 30 个账号槽位和简化 progress API 与本地完整 Progress schema 不兼容。
- 线上资源状态：没有绑定 AppDeploy 二进制资源。

## 数据集与资源边界
- 公共 Word Atlas：datasetId=word-atlas-open，7,298 词，CC BY 4.0；public/atlas 有 37,575 个文件。
- 本地红宝书样板：datasetId=redbook-2027-sample-100，100 词；通过本机 Vite 的 /local/catalog.json 和 /local/media 路由加载，未部署到线上。
- 本地扩充词批次只允许 default_learning_enabled=true 的批次进入学习词库；未通过 QA 的批次不能开放学习。
- 第二张截图的 Today 视觉状态应作为 UI 基线；其中的 100 词样板是否迁入云端，需要单独确认访问范围与数据交付方式。
- 线上静态资源不能假定具有成员权限保护；不能把本地私有数据直接放到公开静态路径。
- public/brand 有 28 个资源，public/sfx 有 24 个资源；这些资源在 Git 中跟踪。后续部署可使用公开仓库 raw CDN，避免把 37,575 个 Atlas 文件整体复制到 AppDeploy。
- 原版 public/sw.js 当前只缓存同源资源；如改用 GitHub raw CDN，需补充受控的跨域运行时缓存策略。

## 已验证与未验证
- 已验证：本地 43 项测试通过；本地完整 UI 源代码仍在；线上 AppDeploy 快照与本地源项目明显不同。
- 未验证：恢复后的 AppDeploy 前端构建、云端 FSRS 完整同步、30 个真实账号并发注册、第 31 个账号拒绝、跨设备冲突合并、离线回连。
- 未声称已完成上述未验证项目。

## 推荐的下一步
1. 以本地模块化原版为唯一前端源头，保留页面和 CSS，不再从简化版继续改 UI。
2. 采用 GitHub raw CDN 提供公共 Atlas/brand/sfx，Vite 构建时不复制 37,575 个本地 Atlas 文件。
3. 云同步单独适配完整 Progress v2 + Settings，使用账号隔离的本地 profile、服务端 revision/CAS 和分块存储；保留本地优先与离线能力。
4. 继续保留 30 人准入上限；不要把简化 words 数据模型映射成 FSRS 状态。
5. 红宝书 100 词样板及 6,529 扩充批次，在确定私有资源访问控制前不上传到公开静态资源；未通过 QA 的扩充批次仍不得开放学习。
6. 完成设计/数据范围确认后，再做单次完整部署，并对照第二张截图验收 Today、Atlas、Learn、Practice、Me、PWA、云同步和数据隔离。

## 关键交接原则
- 第二张截图是视觉和交互基线。
- 原始本地 Git 工作树有未提交改动，必须保留。
- 线上简化版不得被误认为完整项目。
- 每轮部署前先读取最新源快照和本交接文件；部署后追加版本号、测试结果和回滚依据。
