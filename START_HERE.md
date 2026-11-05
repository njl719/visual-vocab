# START HERE · 词光 Visual Vocab 速览

> 一句话：**2027 考研红宝书 6,529 词的看图记词应用**。全库 SVG 场景图已生成；当前正在按词义逐批审核、重绘和构建可回退候选包。

## 我现在就能做的三件事

| 想做什么 | 怎么做 |
| --- | --- |
| 📚 学单词 | 终端 `npm run dev` → 打开 http://localhost:5188 → 每天 10 个新词 + 复习（六种题型，进度存本机） |
| 🖼️ 审图片 | 应用里「我的」→ 图片 QA 审核；注意应用 QA 与项目侧人工语义审查是两道不同的门 |
| 📱 当 APP 用 | `npm run preview` → 手机同 Wi-Fi 打开局域网地址 → 添加到主屏幕 |

## 当前状态（2026-11-05）

- **学习应用**：沿用 11-04 已记录的可用基线；本轮没有修改应用源代码，也没有重新跑完整端到端 UI 回归。
- **发音**：此前记录为 6,527/6,529 词已映射英美双口音；本轮未改音频映射。
- **视觉扩充**：6,529/6,529 张 SVG 已生成。项目侧人工精确图片审核正式账本为 198/6,529；当前 Batch 21 另有 3 词完成来源/义项核验，尚未并入最终人工审核账本。
- **最新候选包**：v19 累计 72 张替代图（v18 的 63 张 + Batch 20 新增 9 张），已完成 ZIP/哈希/分辨率/重复性检查，**默认关闭，尚未激活**。
- **Batch 20**：10 个当前 SVG 全部重新核对；9 个新图通过视觉审核，circumstance 保留原图。联系表和质量报告见交接 31。
- **Batch 21**：force、literally、simply 的当前 SVG、APKG note ID、目标义项与原始例句已核验；对应目标义项在 APKG 的真题命中数分别为 0、1、32（force 的“武力；暴力”是有效词典义项，但不是本语料中的高频考点义项）。旧审核文字中的过期画面描述已纠正。`simply` 新提示词已按红宝书例句 “more than simply having a good idea” 修订。Adobe Firefly 配额尚未恢复；本轮额外两次 ImageGen 仍误生成项目看板，均拒绝导入。候选图仍为 0/3，详见交接 33。
- **Batch 22 来源预审**：vice、form、evil、spite 的 4 个 APKG note ID 已只读核验；当前 SVG 哈希均匹配 scene manifest，但历史队列中的 vice/form/evil 三个哈希已过期。目标义项命中数为 0、29、0、0（不能与词条总频次混淆）。已准备提议提示词与方案，但 Batch 22 尚未激活，严格排在 Batch 21 完成之后，详见交接 34。
- **内容提案待复核**（扩充管线侧执行）：
  1. `.local/visual-expansion/meaning-review-queue.proposals.json` — 45 词缺义项释义（含 7 处词性纠错）
  2. `.local/visual-expansion/qa-triage/collision-fixes-proposal.json` — 23 簇 81 词构图区分（slug 已校验）
  3. `.local/visual-expansion/content-anomaly-proposals.json` — 4 条内容异常根因与处置

## 下一步

- [ ] Firefly 配额重置后（预计 2026-11-06 08:00 新加坡时间）继续 Batch 21：使用与 Batch 20 风格统一的 v3 提示词，一词一图，逐张预览审核后才转换为 WebP。
- [ ] Batch 21 全部通过后更新主审核账本、构建累计 v20 候选包并做哈希/分辨率/重复性检查。
- [ ] 之后按冻结顺序继续 Batch 22、23、24、26；每批都做独立视觉审核、哈希检查和 Markdown 交接。
- [ ] 候选图未经明确批准不得激活；保留原 SVG 回退。
- [ ] GitHub 远端当前为 `designfuchen/word-atlas`，本机分支为 `visual-vocab`。已连接的 `njl719` 账号对该仓库只有读取权限（push=false），不要尝试推送或覆盖远端。
- [ ] 保留当前工作树中既有的未提交改动，不执行 reset/clean。

## 最新交接与路线

- **最新交接**：`docs/handoffs/2026-11-05-35-batch21-image-qa-gate.md`
- **Batch 21 来源证据**：`.local/image-audit/generated/20261105/batch21-source-revalidation.json`
- **Batch 21 原图联系表**：`.local/image-audit/generated/20261105/batch21-source-contact-sheet.png`
- **Batch 21 新图提示词**：`.local/image-audit/generated/20261105/batch21-image-prompts-v3.json`（v2 保留作审计，不再用于生成）
- **Batch 21 设计计划**：`.local/image-audit/generated/20261105/batch21-image-plan-v3.md`
- **Batch 21 APKG 例句/词频审计**：`.local/image-audit/generated/20261105/batch21-apkg-example-review-v1.md`
- **Batch 21 候选图工作区**：`.local/image-audit/generated/20261105/batch21-candidates/README.md`
- **Batch 21 自动图像审计**：`.local/image-audit/generated/20261105/batch21-candidates/audit_batch21_candidate_assets.py`
- **Batch 21 技术审计结果**：`.local/image-audit/generated/20261105/batch21-candidates/previews/batch21-technical-audit-v1.md`
- **Batch 21 人工审核表**：`.local/image-audit/generated/20261105/batch21-candidates/manual-visual-review-v1.json`
- **Batch 21 审核后转换脚本**：`.local/image-audit/generated/20261105/batch21-candidates/convert_only_visually_approved_batch21.py`
- **Batch 21 QA Gate 验证脚本**：`.local/image-audit/generated/20261105/batch21-candidates/verify_batch21_qa_gate.py`
- **Batch 22 来源/词频预审**：`.local/image-audit/generated/20261105/batch22-source-preflight-v1.md`
- **Batch 22 机器可读预审状态**：`.local/image-audit/generated/20261105/batch22-preflight-status-v1.json`
- **Batch 22 提议提示词（未激活）**：`.local/image-audit/generated/20261105/batch22-image-prompts-proposed-v1.json`
- **Batch 22 提议设计计划（未激活）**：`.local/image-audit/generated/20261105/batch22-image-plan-proposed-v1.md`
- **Batch 22 预审验证脚本**：`.local/image-audit/generated/20261105/verify_batch22_preflight.py`
- **ImageGen 拒绝记录**：`.local/image-audit/generated/20261105/batch21-imagegen-rejected-attempts-v1.json`
- **v19 图片质量报告**：`.local/image-audit/generated/20261105/priority-replacements-v19-candidates/batch20-image-quality-report-v3.md`
- **v19 构建报告**：`.local/image-audit/generated/20261105/priority-replacements-v19-merge-20261105/PACK_BUILD_REPORT.json`
- **交接史**：`docs/handoffs/` — 每阶段的改动、证据、遗留与下一步
- **可行性/路线图**：`docs/feasibility-and-roadmap.md`
- **扩充方案**：`docs/visual-expansion-plan.md`
- **词表来源审计**：`docs/WORDLIST_AUDIT.md`
- **学习模型/题型**：`docs/learning-model.md`

隐私边界：红宝书衍生数据只在 `.local/`（Git 忽略）；候选图包和审计证据不等于已授权发布或启用。
