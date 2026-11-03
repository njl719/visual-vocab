# Handoff 11: 审核台接入预审分诊（徽标/碰撞筛选/批次导航）

- Date: 2026-11-03
- Project root: C:\Users\南金林\Desktop\Visual Vocab
- Branch: visual-vocab（本轮改动已提交，工作区干净）
- 前序交接：09（QA 预审分诊）、10（审核台）

## Completed

审核台（`#/qa`）与预审分诊工具（交接 09）打通，审核员现在"看着理由审图"：

1. **预审徽标**：`/local/qa-expansion/index.json` 聚合清单自动注入 `qa_triage.json` 的标记（338 条）；卡片上显示徽标，A 类（语义脱钩）红色高亮。
2. **碰撞簇筛选**：新增筛选页签，正好 261 张（与预审 D 类一致）；首张 judicial 即显示「D: 场景组合与 law、lawsuit、leg…」徽标 + 「⚠ 构图碰撞：与 law、lawsuit、legal、govern 场景组合相同」。
3. **批次跳转**：下拉选择批次直达（配合按批作业；新批次由管线生成后自动出现在下拉）。

验证：`npx tsc -b` 0 错误；`npm test` 36/36；`npm run build` 通过；浏览器实测碰撞筛选 1/261、徽标、警告、图加载全部正常。

## GitHub 备份通道（未完成，需用户操作）

`gh` CLI 未登录（`gh auth status` → not logged in）。建立远端备份需要用户执行其一：

- `gh auth login`（交互式授权）后告知执行者，即可建**私有**仓库 `visual-vocab` 并推送（仓库内容已审计：仅代码/模板/文档，红宝书衍生数据全部在 `.local/` 不入库）；
- 或在 GitHub 网页自建空私有仓库，把远端地址给执行者。

## Incomplete / known issues

1. 人工 QA 仍未开始（工具全部就绪：预审清单 + 审核台 + 管线回写）。
2. 批次下拉在"未审/优先组"筛选下会切回"全部"视图（简化实现），影响很小。
3. B 类（弱关联）徽标与 A/D 同样式，仅 A 类高亮；如需可再加灰阶。

## Next steps

1. 用户：`gh auth login` 后让执行者完成远端备份；开始每日"学词 + 审图"。
2. 并行会话：Batch 016 渲染后重跑 `qa_triage.py`（新批次自动进入审核台与预审）。
3. 可选打磨：审核台显示每批通过率统计、按预审标记排序（A 类优先）。
