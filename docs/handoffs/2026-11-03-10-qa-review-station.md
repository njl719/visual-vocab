# Handoff 10: 应用内图片 QA 审核台

- Date: 2026-11-03
- Project root: C:\Users\南金林\Desktop\Visual Vocab
- Branch: visual-vocab（本轮改动已提交，工作区干净）
- 前序交接：09（QA 预审分诊）

## Completed

### `#/qa` 图片 QA 审核台——人工语义 QA 的作业界面

把 1,500 张扩充图的"盲审"变成可操作的审核流程（回应交接 09 的瓶颈）：

- **入口**：`我的` 页「图片 QA 审核」→ 进入审核台；或直接访问 `#/qa`。仅开发/预览服务器可用（数据通道在 `.local`）。
- **作业流程**：逐张显示 场景图 + 词头 + 义项 + 记忆线索 → 点「合格」或三种退回（与义项不符 / 与其他词易混 / 看不懂）→ 自动跳下一张。键盘 `1`=合格、`2/3/4`=三种退回、`←/→` 翻页。
- **筛选**：未审（默认）/ 优先组（抽象·易混，对应交接 09 的 422 条）/ 全部。
- **碰撞提示**：当前图与其它词共用"背景+元素组合"时显示 ⚠ 提示（对应交接 09 的 113 簇问题，审核时可现场确认混淆程度）。
- **判定存储**：独立 localStorage 键 `visual-vocab:qa-verdicts`，与学习进度完全隔离；支持「导出 JSON」下载。
- **管线闭环**：「同步到管线」POST 到 `/local/qa-expansion/verdicts` → 写 `.local/visual-expansion/qa-triage/app-verdicts.json`；`scripts/qa_apply.py`（新增）按批次写 `qa-verdicts.json` 并在 `QA_REPORT.json` 追加 `human_qa` 统计（只增不覆盖既有字段）。

### 技术构成

- `vite.config.ts`：中间件新增三条路由（GET 批次聚合清单 / GET 批次 SVG / POST 判定落盘），私有数据不出 `.local`。
- `src/lib/qaVerdicts.ts`（+测试）：判定存取、净化、导出载荷。
- `src/pages/QaReview.tsx`：审核台页面；`src/lib/router.ts` 新增 `qa` 路由；`App.tsx` 路由分支（focus 模式）与引导豁免；`Me.tsx` 入口；`app.css` 审核台样式。

### 验证证据

- `npx tsc -b` 0 错误；`npm test` **36/36**（新增 2 个判定净化测试）；`npm run build` 通过。
- 端到端（浏览器）：15 批 1,500 项聚合加载 → radiate 合格、radical 退回（与义项不符）→ 判定持久化 → 同步落盘 `app-verdicts.json` → `qa_apply.py` 写回 b001 的 `qa-verdicts.json` 与 `QA_REPORT.human_qa`。
- **测试数据清理**：上述 2 条判定仅用于验证闭环，已从批次文件、`app-verdicts.json` 与浏览器存储中全部清除——批次 QA 数据零污染。审核台截图见会话记录。

## Incomplete / known issues

1. 人工 QA 本身仍未开始（工具就绪，人未审）——这正是本工具存在的目的。
2. 审核台未展示 qa_triage 的 A/B 类标记列（可后续在卡片上加"预审标记"徽标，提醒优先细看）。
3. 批次间跳转需经筛选器，无批次导航条；优先组 422 条审完后建议加"碰撞簇"筛选。
4. Vite 开发服务器偶发 HMR 漏更新 `src/lib/router.ts`（本轮实测遇到，重启服务器解决）；构建产物不受影响。

## Next steps

1. **用户每天 10–15 分钟**：打开 `#/qa`，按"优先组→全部"的顺序过图；退回时选对理由。
2. 每次审完点「同步到管线」；批内通过率达标后由扩充管线（并行会话）把该批 `default_learning_enabled` 翻转。
3. 并行会话：按交接 09 的 113 簇清单修订构图，修订后重跑 `python -I scripts/qa_triage.py` 复扫。
