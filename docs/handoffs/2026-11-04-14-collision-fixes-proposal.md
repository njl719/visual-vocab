# Handoff 14: 构图碰撞簇区分提案（含簇数更正）

- Date: 2026-11-04
- Project root: C:\Users\南金林\Desktop\Visual Vocab
- Branch: visual-vocab（本轮改动已提交，工作区干净）
- 前序交接：09（QA 预审）、13（释义提案）

## Completed

### 1. 更正：碰撞簇实为 23 个，非 113 个

交接 09/11/12 所称"113 个碰撞簇"是**计算错误**。精确重算：261 条 D 类标记涉及 **81 个词**，连通分量归并后为 **23 个簇**（1×10 词 + 6×4 词 + 16×3 词）。`TRIAGE-REPORT.md` 的 AI 意见节已就地更正。对结论无实质影响（修订对象是"簇"而非标记条数），但数字以本交接为准。

### 2. 逐词区分元素提案（23 簇 81 词全覆盖）

新增 `scripts/build_collision_fixes_proposal.py`，产出 `.local/visual-expansion/qa-triage/collision-fixes-proposal.json`：

- **每词**：专属元素三元组 + 建议背景 + 一句区分理由（如 enforce=工人+法典+工厂、judicial=法官+法槌+天平+法庭、law=阅读法典+图书馆、lawsuit=对立双方+诉状+法庭）。
- **策略**：同簇每词至少一个专属元素或专属背景；抽象词用构图隐喻（如 alternate=多米诺+箭头、concurrent=平行线+时钟）。
- **程序化校验**：所有资产/背景 slug 对照 `scene_illustrations.py` 现有词汇表（124 道具 + 18 姿态 + 9 族变体 + 37 背景），**0 个非法 slug**；簇内元素组合**两两互异**（无新碰撞）。
- 期间修复两个工具自身 bug：BG_TYPE 键提取正则（行首锚点漏掉同行多键）、stage 是道具不是背景。

### 健康回归

本轮未改运行时代码。仓库 17 个提交，工作区干净。

## Incomplete / known issues

1. 提案中的元素组合是**语义层面的区分设计**，实际重渲染还需管线侧按 scene-design schema 补坐标/图层（并行会话职责）。
2. 长尾风险：提案仅保证簇内互异；全库还有 1,419 张非碰撞图的组合分布未审，QA 通过一批时可能暴露新的相邻相似。
3. 45 词释义提案（交接 13）与 4 条内容异常仍未复核。

## Next steps

1. 并行会话：按 `collision-fixes-proposal.json` 重新设计 81 词的场景并重渲染 → 重跑 `qa_triage.py` 复扫（D 类应归零）→ 用户在 `#/qa` 复审。
2. 用户：`gh auth login`；每日学词 + 审图。
