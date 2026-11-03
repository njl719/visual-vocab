# Handoff 15: 4 条词条内容异常调查结案

- Date: 2026-11-04
- Project root: C:\Users\南金林\Desktop\Visual Vocab
- Branch: visual-vocab（本轮改动已提交，工作区干净）
- 前序交接：13（释义提案）、14（碰撞簇区分提案）

## Completed

### 内容异常队列（lexicon-content-review-queue.json）4 条全部查清

对原始 APKG Definition 字段（HTML 剥离后按『词性 + 中文释义』成对结构解析）取证，产出 `.local/visual-expansion/content-anomaly-proposals.json`（证据文件 `content-anomaly-evidence.json` 同目录）：

| 词 | 根因 | 结论 |
| --- | --- | --- |
| license | **提取遗漏**：源有 v. + n. 两个义项节，lexicon 只取了 v. | 提案增补 `n. 批准；许可`；真题语境的"执照"义有例句支持，是否单独立义请人工裁定 |
| anchor | **提取遗漏**：源明确含 `n./v. 主持（电视、广播节目）` | 提案增补主持义 |
| concern | **源数据干净**，嵌入句子是 lexicon 提取侧缺陷 | 按源 5 个规整义项重新提取；并排查提取器对义项节内嵌说明的处理 |
| message | **源数据本身有误**："购物；买东西"混入 message 义项节 | 拒绝该义（保留拒绝记录，不静默删除）；提案 `n. 消息；信息；（手机）短信息 + 要旨，寓意`，标注"源错误修正" |

至此，扩充计划的三个复核队列全部有提案就绪：
1. `meaning-review-queue`（45 词）→ 交接 13 提案
2. `lexicon-content-review-queue`（4 条）→ 本交接提案
3. QA 人工语义审核 → 审核台 + 分诊提案（交接 09/10/14）

## Incomplete / known issues

1. 三份提案均**待并行会话人工复核后合入** lexicon.json / 批次设计；本会话不直接改动管线数据。
2. `concern` 的提取器缺陷修复涉及管线侧代码（`extract_visual_lexicon.py` 的义项切分逻辑）。

## Next steps

1. 并行会话：复核三份提案（45 释义 + 4 内容异常 + 81 词构图），合入后重跑 `qa_triage.py` 复扫。
2. 用户：`gh auth login`；每日学词 + 审图。
