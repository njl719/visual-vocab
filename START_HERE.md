# START HERE · 词光 Visual Vocab 速览

> 一句话：**2027 考研红宝书 6,529 词的看图记词应用**——100 词样板已可日常使用，1,500 张扩充图已生成待人工 QA，QA 通过的批次会自动进入学习词库。

## 我现在就能做的三件事

| 想做什么 | 怎么做 |
| --- | --- |
| 📚 学单词 | 终端 `npm run dev` → 打开 http://localhost:5188 → 每天 10 个新词 + 复习（六种题型，进度存本机） |
| 🖼️ 审图片（帮扩充批次过 QA） | 应用里「我的」→ 图片 QA 审核 → 按预审排序逐张点合格/退回 → 点「同步到管线」 |
| 📱 当 APP 用 | `npm run preview` → 手机同 Wi-Fi 打开局域网地址 → 添加到主屏幕 |

## 当前状态（2026-11-04）

- **学习应用**：✅ 全功能可用（看图/听音/拼写/看图回忆/选义 + 初见自评 + 图片反馈 + FSRS + PWA）
- **发音**：✅ 全部 6,527/6,529 词已映射英美双口音（源包音频，按稳定 ID 取用）
- **视觉扩充**：1,500/6,529 张 SVG 已生成，**待人工语义 QA**（审核台就绪）
- **三份提案待复核**（扩充管线侧执行）：
  1. `.local/visual-expansion/meaning-review-queue.proposals.json` — 45 词缺义项释义（含 7 处词性纠错）
  2. `.local/visual-expansion/qa-triage/collision-fixes-proposal.json` — 23 簇 81 词构图区分（slug 已校验）
  3. `.local/visual-expansion/content-anomaly-proposals.json` — 4 条内容异常根因与处置

## 待人完成

- [ ] 你：每天学词 + 审图（QA 通过后批次自动接入学习 UI，应用零改动）
- [ ] 你/执行者：`gh auth login` → 建私有远端备份（仓库内容已审计，可安全推送）
- [ ] 扩充管线侧：复核三份提案 → 修订重渲染 → 重跑 `python -I scripts/qa_triage.py` 复扫

## 去哪找更多信息

- **交接史（01–16）**：`docs/handoffs/` — 每阶段的改动、证据、遗留与下一步
- **可行性/路线图**：`docs/feasibility-and-roadmap.md`
- **扩充方案**：`docs/visual-expansion-plan.md`
- **词表来源审计**：`docs/WORDLIST_AUDIT.md`
- **学习模型/题型**：`docs/learning-model.md`
- 隐私边界：红宝书衍生数据只在 `.local/`（Git 忽略），仓库本身可安全开源/推送
