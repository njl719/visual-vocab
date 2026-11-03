# Handoff 08: 全量入库、易混词干扰项落地

- Date: 2026-11-03
- Project root: C:\Users\南金林\Desktop\Visual Vocab
- Branch: visual-vocab（**工作区已全部提交，状态干净**）
- 前序交接：07（双工作流对账）；并行会话交接 07–19 亦已入库

## Completed

### 1. 修复仓库结构隐患：稀疏检出规则扩充

- 原稀疏规则只覆盖上游最小集合（src、4 个 docs、根配置），项目自有目录（data/、tests/、scripts 大部、docs/handoffs、public/）都在规则外——**未来任何 git checkout/switch 可能把磁盘上的未跟踪/已跟踪文件清掉**。
- 已扩充为 `/data/** /docs/** /public/** /scripts/** /tests/** THIRD_PARTY_NOTICES.md`。副作用：上游的 scripts/atlas、docs/assets 等被物化到磁盘（体积小，属正常上游文件）。
- 注意：Git Bash 下向 sparse-checkout 添加根目录文件时路径会被 MSYS 转义（`/xxx` → `C:/Program Files/Git/xxx`），用不带前导斜杠的形式。

### 2. Git 身份与提交（5 个，全部本地，未推送）

仓库此前未配置身份，已设置**仓库级**身份（不动全局）：`南金林 <nanjinlin@local>`；如需改名：`git config user.name/user.email` 后 `git commit --amend --reset-author`。

| Commit | 内容 |
| --- | --- |
| `4a91a938` redbook | 词库来源核验、导入管线、100 词样板、音频映射、交接 01–04 |
| `bc535f0b` app | 启动修复、品牌、样板接入、recall 题型、初见自评、图片反馈、PWA、易混词数据文件、交接 05–07 |
| `d01b5eb9` visual-expansion | 扩充管线脚本、批次质量闸门、扩充计划文档、UI 验证脚本 |
| `4184e9a9` docs | 并行会话交接 07–19 归档 + make_icons.py 补遗 |
| `a6dc3a01` app | **易混词干扰项注入**（本轮落地） |

**未推送**：远端只有 upstream（禁止推送）；本项目尚无自己的远端，如需备份可在 GitHub 建私有仓库后 `git remote add origin && git push -u origin visual-vocab`。

### 3. 易混词干扰项（交接 07 待办配方落地）

- `src/store/session.ts` `distractors()`：meaning/picture 题保留一个干扰项槽位给配对词（词对数据 `src/lib/confusables.ts`，5 组：object↔subject、conduct↔contract、address↔account、content↔context、maintain↔reserve）。
- `src/pages/Learn.tsx`：答错且选中配对词时，反馈页显示「易混词：<词> <释义>」。
- `src/styles/app.css`：`.feedback-confuse` 样式。

**验证证据**：

- Node 直调真实 `distractors()`：5 组词对 × meaning/picture 两题型，配对词 100% 出现在干扰项中，选项数恒为 4（注意测试桩需满足 `order === 数组下标` 的真实不变量）。
- `npx tsc -b` 0 错误；`npm test` 34/34；`npm run build` 通过。
- 浏览器端到端：subject 选义题选到 object → 反馈出现「易混词：object n. · 物体；对象；反对」，FSRS 记 Again。测试用 localStorage 进度已清理。
- IAB 备注：本会话末段 Playwright 定位器多次超时，属内置浏览器瞬时问题；快照 + evaluate 点击完成验证，非应用缺陷。

## 并行会话进度更新（来自其交接 19）

- Batch 014（1301–1400）、015（1401–1500）已完成设计与渲染；Batch 016 已准备。**全量扩充实际已达约 1,500/6,529 张 SVG**（`docs/visual-expansion-plan.md` 中的 1,300 为其写作时快照）。
- 所有扩充图仍 `pending_human_qa`、不进默认学习 UI；下一步为 Batch 016 设计渲染。

## Incomplete / known issues

1. 人工语义 QA（1,500 张）仍是图片 v2 最大未决项。
2. `vv-1-local` SW 缓存无容量上限（全量词接入时需 LRU 策略，见交接 06）。
3. `docs/visual-expansion-plan.md` 的进度数字（1,300）落后于交接 19（1,500），下一位可顺手刷新。
4. 远端备份未配置。

## Next steps

1. 用户开始日常使用（五种题型 + 自评 + 图片反馈齐备；`npm run dev` 5188）。
2. 并行会话按其路线推进 Batch 016+ 与人工 QA；QA 通过批次才接默认学习目录。
3. 如需异地备份：建私有 GitHub 远端并推送。
