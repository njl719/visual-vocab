# Handoff 22: 备份完成、双会话策略冲突记录与 ChatGPT 中继通道

- Date: 2026-11-04
- Project root: C:\Users\南金林\Desktop\Visual Vocab
- Branch: visual-vocab
- 前序交接：21（回退层质量提升）

## Completed

### 1. 数据备份完成（不依赖 gh）

- `D:\Visual-Vocab-backup-2026-11-04.zip`：**1,219 MB**（原始 2,091 MB / 44,860 文件），`testzip` 完整性 OK。
- 包含：仓库全部（含 .git 历史）、`.local/visual-expansion/`（66 批设计/清单/QA 数据）、`audio-map.json`、**源 APKG（287MB）**。
- 排除：`unpacked/`（65k 音频，可由 APKG 重解）、`node_modules/`、`dist/`。

### 2. 双会话策略冲突（重要，需用户仲裁）

本会话 Phase A 曾按已批准计划把学习准入改为「命中层自动可学（事后反馈 QA）」；**并行会话（ChatGPT）随后恢复了严格批次门禁**并配套测试（`design provenance never bypasses the human-QA batch gate`，43/43 全绿），且在 vite.config 中显式注释「Learning admission remains controlled exclusively by default_learning_enabled」。

- **现状**：树以严格门禁为准（本会话不对抗，避免拉锯）；学习词库回落至 100 词样板。
- **两个立场**：
  - 严格门禁（ChatGPT）：候选图必须逐张人工审查后才可学——质量最优，但 6,529 张的人工审核量巨大。
  - 事后反馈（本会话原案）：命中层（80%）直接可学，靠应用内图片反馈做事后筛——立即恢复学习流，劣图用中标记后重做。
- **请用户二选一**（或指定混合：如命中层先开、每批抽 10 张抽检）。切换只需改 `expansion.ts` 的 `learningAdmitted` 一个函数 + 测试，任一会话 5 分钟完成。

### 3. ChatGPT 协作中继（受技术限制的现实方案）

- 直连尝试失败：chatgpt.com 匿名/`curl -k` 均 404，WebFetch 证书错误——**执行环境无法读取或对话 ChatGPT**。
- 已建中继协议 `docs/relay/CHATGPT-RELAY.md`：用户把 ChatGPT 产出（场景设计 JSON / 成图 PNG / 审核意见 / 方案 md）粘贴或另存到 `.local/chatgpt-inbox/`，执行者每轮读取整合；含给 ChatGPT 的即用提问模板。
- **重要发现**：ChatGPT 桌面版可直接读写本项目文件——它就是「并行会话」本体（handoff 21–32 均出自它）。文件系统即中继，无需复制粘贴的部分已经天然打通。

### 4. 执行者间的数据互通（已完成）

- 本会话的 642 条预审标记已按 ChatGPT 的选择器格式导出：`.local/image-audit/full-audit-20261104/zcode-triage-priorities.json`（排除双方已重叠的 200 个已审词；high 21 / medium 390 / low 201）——供其 Firefly 批次排序。
- 其审查产出（188 张主账本、v18 候选包 63 张、batch 8–24 decisions）本会话已读取并对齐。
- QA 图片路由支持 png/jpg/webp（为 Firefly 候选图进审核台准备）。

## Incomplete / known issues

1. 策略冲突待用户仲裁（见上）——当前树为严格门禁。
2. Firefly 配额（GMT 00:00 重置）限制 ChatGPT 的候选图生成节奏。
3. 本会话 Phase D（b017–019 的 51 个回退词精设计）挂起——等策略仲裁后走 ChatGPT 中继或本会话执行皆可。
4. 全部 6,529 张图 `pending_human_qa`，人工审核是唯一剩余闸门。

## Next steps

1. 用户仲裁准入策略（严格门禁 vs 事后反馈 vs 混合抽检）。
2. 用户：开始使用 ChatGPT 中继（按 relay 协议粘贴产出）。
3. 仲裁后任一会话执行策略切换并回归测试。
