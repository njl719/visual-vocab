# Handoff 13: 缺义项队列 45 词的带证据释义提案

- Date: 2026-11-03
- Project root: C:\Users\南金林\Desktop\Visual Vocab
- Branch: visual-vocab（本轮改动已提交，工作区干净）
- 前序交接：12（审核台终版打磨与文档收口）

## Completed

### 45 词缺义项队列的释义提案（内容管线堵点）

`meaning-review-queue.json` 的 45 个词（全是 afternoon/another/both/数字词等"简单基础词"，APKG Definition 字段恰好缺中文义项）阻塞着 45 个词的图片扩充。本轮：

1. **证据抓取**：新增 `scripts/fetch_meaning_evidence.py`（dictionaryapi.dev 公共词典 API，温和限速，支持 a/an、okay/OK 组合词头拆分查询），45 词中 39 词取得 API 证据，6 词（功能词 my/our/their/your/every/everywhere 等，API 本无词条）按 Cambridge/Merriam-Webster 词目参考标注。quart/whose/OK 的瞬时 502 已重试成功；gallon 仍 502，按参考词典标注。
2. **释义提案**：`.local/visual-expansion/meaning-review-queue.proposals.json`（机器可读）+ `MEANING-PROPOSALS.md`（对照表）。每词含：提案词性（**修正队列 7 处源数据词性错误**：four、a/an 标 v.，worldwide、nationwide、both、eighty 标 n. 等）、提案中文义项、证据来源、置信度（全部 high——初阶词汇）。
3. **边界**：提案文件不改动 lexicon.json 与队列本身；须人工复核后由扩充管线执行者合入，并把对应词从 `meaning-review-queue.json` 移除。

### 健康回归

- 本轮未改运行时代码（仅新增只读抓取脚本）。仓库状态：14 个提交，工作区干净。

## Incomplete / known issues

1. 45 条提案**未经人工复核**——复核合入是扩充管线侧动作（并行会话），合入后这 45 词即可进入 scene-design 批次。
2. `lexicon-content-review-queue.json` 的 4 条内容异常（license/anchor/concern/message 的字段切分问题）仍待查原始 APKG 字段边界——属管线侧，本轮未动。
3. GitHub 远端备份仍等 `gh auth login`。

## Next steps

1. 并行会话：复核 45 条提案 → 合入 lexicon → 从队列移除 → 纳入后续批次；顺带处理 4 条内容异常。
2. 用户：`gh auth login` 开备份；每日学词 + 审图。
