"""把缺义项提案与内容异常处置合入 lexicon.json（幂等、带前置断言）。

依据：
- .local/visual-expansion/meaning-review-queue.proposals.json（45 词，词典证据）
- .local/visual-expansion/content-anomaly-proposals.json（4 词，源字段取证）

合入动作：
- 45 词：senses_zh = 提案义项，meaning_status = "reviewed_from_dictionary"，
  meaning_evidence 记录证据与提案来源。
- 4 异常：外科手术式清洗 senses_zh（前置断言当前值匹配，防盲写），
  status 按证据类型设为 reviewed_from_source_examples / reviewed_from_dictionary。

运行：python -I scripts/apply_meaning_proposals.py
（合入后需重跑 python -I scripts/build_visual_expansion_index.py 重建索引与队列）
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / ".local/visual-expansion"
LEXICON = BASE / "lexicon.json"
PROPOSALS = BASE / "meaning-review-queue.proposals.json"
OUT_LOG = BASE / "qa-triage/meaning-merge-log.json"

EVIDENCE_DICT = "reviewed_from_dictionary 提案（AI 预审，词典证据 api.dictionaryapi.dev / Cambridge·M-W 参考）；用户指令『全部完善好』授权合入（2026-11-04）"

# 4 条内容异常的外科手术式清洗：(词头, 期望当前 senses_zh, 清洗后 senses_zh, 新状态, 证据)
ANOMALY_FIXES = [
    (
        "license",
        ["批准；许可", "英文定义是 official document，虽中文标签只写批准/许可。 n. 放肆；放纵", "放荡；纵欲；淫乱"],
        ["批准；许可", "放肆；放纵", "放荡；纵欲；淫乱"],
        "reviewed_from_source_examples",
        "源字段确含 v.（批准；许可）与 n.（批准；许可/放肆/放荡）义项节；『执照，许可证』义由真题例句（license suspension 等）支持",
    ),
    (
        "anchor",
        ["锚", "给以安全感的人（或物）；精神支柱；顶梁柱", "主持（电视、广播节目）", "英文定义为 presents a live radio/television programme 的人。 v. 抛锚；下锚", "使固定；扣牢；系牢", "使扎根；使基于"],
        ["锚", "给以安全感的人（或物）；精神支柱；顶梁柱", "主持（电视、广播节目）", "抛锚；下锚", "使固定；扣牢；系牢", "使扎根；使基于"],
        "reviewed_from_source_examples",
        "源字段 n./v. 均含『主持（电视、广播节目）』；嵌入英文说明为提取噪声，已剥离",
    ),
    (
        "concern",
        ["影响；涉及；牵涉", "与…有关；涉及", "让（某人）担忧", "（对…）感兴趣", "（尤指许多人共同的）担心，忧虑", "关爱；关心", "B） 他主要关注 人文学科 ： 文学 、 语言 、 哲学 等。 义项依据：关注人文学科 n. （对人、组织等）重要的事情", "（某人）负责的事，有权知道的事", "公司；商行；企业"],
        ["影响；涉及；牵涉", "与…有关；涉及", "让（某人）担忧", "关爱；关心", "公司；商行；企业"],
        "reviewed_from_source_examples",
        "源字段 5 个义项头规整成对；嵌入例句标注与『感兴趣』为提取噪声，已按源证据清除",
    ),
    (
        "message",
        ["（书面或口头的）信息，消息，音信", "电邮信息；（手机）短信息", "（书、演讲等的）要旨，要点，教训", "（从大脑发给身体某部位或身体某部位向大脑发送的）信息", "购物；买东西", "（给某人）发短信，发即时信息"],
        ["（书面或口头的）信息，消息，音信", "电邮信息；（手机）短信息", "（书、演讲等的）要旨，要点，教训", "（从大脑发给身体某部位或身体某部位向大脑发送的）信息", "（给某人）发短信，发即时信息"],
        "reviewed_from_dictionary",
        "『购物；买东西』为源包编辑错误（该义属 shopping），经调查后拒绝并保留拒绝记录（content-anomaly-proposals.json）",
    ),
]


def main() -> int:
    lexicon = json.loads(LEXICON.read_text(encoding="utf-8"))
    by_id = {row["id"]: row for row in lexicon}
    proposals = json.loads(PROPOSALS.read_text(encoding="utf-8"))["proposals"]

    merged, already, anomalies = 0, 0, 0
    for p in proposals:
        row = by_id.get(p["id"])
        if row is None:
            raise ValueError(f"proposal id not in lexicon: {p['id']}")
        if row["meaning_status"] == "reviewed_from_dictionary":
            already += 1
            continue
        if row["meaning_status"] != "needs_review":
            raise ValueError(f"{p['id']}: unexpected status {row['meaning_status']}")
        row["senses_zh"] = [p["proposed_sense_zh"]]
        row["meaning_status"] = "reviewed_from_dictionary"
        row["meaning_evidence"] = EVIDENCE_DICT
        merged += 1

    for hw, expect, fixed, status, evidence in ANOMALY_FIXES:
        row = next(r for r in lexicon if r["headword"] == hw)
        if row["senses_zh"] == fixed and row["meaning_status"] == status:
            anomalies += 1
            continue
        if row["senses_zh"] != expect:
            raise ValueError(f"{hw}: 当前 senses_zh 与取证时不一致，拒绝盲写")
        row["senses_zh"] = fixed
        row["meaning_status"] = status
        row["meaning_evidence"] = evidence
        anomalies += 1

    LEXICON.write_text(json.dumps(lexicon, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    remaining = sum(1 for r in lexicon if r["meaning_status"] == "needs_review")
    Path(OUT_LOG).write_text(json.dumps({
        "merged_from_proposals": merged, "already_merged": already,
        "anomaly_fixed": anomalies, "remaining_needs_review": remaining,
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({
        "merged_from_proposals": merged, "already_merged": already,
        "anomaly_fixed": anomalies, "remaining_needs_review": remaining,
    }, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
