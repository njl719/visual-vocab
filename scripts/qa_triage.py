"""视觉扩充批次的人工 QA 预审分诊（只读）。

对 .local/visual-expansion/batches/ 下已渲染批次逐词做启发式语义预审，
把人工 QA 的注意力引向最可疑的图；不修改任何批次文件。

检查项：
  A cue_sense_zero_overlap  记忆线索与义项无任何共享汉字（语义脱钩风险）
  B cue_sense_weak_overlap  有共享汉字但无双字词重叠（弱关联，提示复核）
  C duplicate_cue           相同记忆线索出现在不同词条（复制粘贴错误）
  D scene_collision         相同背景+元素组合用于不同词条（易混淆）
  E short_cue               线索过短（<10 字），画面线索可能不足
  F sense_mismatch          manifest 义项与 lexicon.json 词义不一致
  G priority_group          抽象/易混组：视觉锚点最弱，优先人工复核

输出 .local/visual-expansion/qa-triage/{triage.json, TRIAGE-REPORT.md}。

运行：python -I scripts/qa_triage.py
"""
from __future__ import annotations

import json
import re
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / ".local/visual-expansion"
OUT = BASE / "qa-triage"
PRIORITY_GROUPS = {"abstract", "confusable_or_polysemy"}
CJK = re.compile(r"[\u4e00-\u9fff]")


def cjk_chars(text: str) -> set[str]:
    return set(CJK.findall(text or ""))


def cjk_bigrams(text: str) -> set[str]:
    chars = [c for c in text or "" if CJK.match(c)]
    return {"".join(pair) for pair in zip(chars, chars[1:])}


def load_lexicon() -> dict[str, dict]:
    lex = json.loads((BASE / "lexicon.json").read_text(encoding="utf-8"))
    items = lex.get("items") if isinstance(lex, dict) else lex
    out: dict[str, dict] = {}
    for it in items or []:
        key = it.get("id") or f"bo{it.get('book_order')}"
        out[key] = it
    return out


def main() -> int:
    lexicon = load_lexicon()
    batches = sorted(p for p in (BASE / "batches").iterdir() if p.is_dir())
    items: list[dict] = []
    skipped_batches: list[str] = []
    for bdir in batches:
        manifest = bdir / "scene-manifest.json"
        if not manifest.exists():
            skipped_batches.append(bdir.name)
            continue
        data = json.loads(manifest.read_text(encoding="utf-8"))
        for it in data.get("items", []):
            items.append({**it, "_batch": bdir.name})
        if bdir.name not in {it["_batch"] for it in items}:
            # 目录没有 items（只 prepared），记录跳过
            pass

    # --- 全库级统计 ---
    cue_by_word: dict[str, list[str]] = defaultdict(list)
    for it in items:
        cue_by_word[it["memory_cue"].strip()].append(it["headword"])
    scene_use: dict[tuple, list[str]] = defaultdict(list)
    for it in items:
        key = (it.get("background"), tuple(sorted(it.get("assets", []))))
        scene_use[key].append(it["headword"])

    flags: list[dict] = []
    priority: list[dict] = []
    for it in items:
        sense = it.get("target_sense", "")
        cue = it.get("memory_cue", "")
        reasons: list[str] = []

        sense_chars = cjk_chars(sense)
        cue_chars = cjk_chars(cue)
        if sense_chars and cue_chars and not (sense_chars & cue_chars):
            reasons.append("A: 线索与义项无共享汉字（语义脱钩风险）")
        elif sense_chars and cue_chars and not (cjk_bigrams(cue) & cjk_bigrams(sense)):
            reasons.append("B: 线索与义项无双字词重叠（弱关联）")
        if len(CJK.sub("", cue).strip() + "".join(cue_chars)) < 10:
            reasons.append("E: 线索过短")
        same_cue = [w for w in cue_by_word.get(cue.strip(), []) if w != it["headword"]]
        if same_cue:
            reasons.append(f"C: 线索与 {'、'.join(same_cue[:3])} 完全相同")
        scene_mates = [w for w in scene_use.get((it.get("background"), tuple(sorted(it.get("assets", [])))), []) if w != it["headword"]]
        if scene_mates:
            reasons.append(f"D: 场景组合与 {'、'.join(scene_mates[:3])} 相同（易混淆）")
        lex = lexicon.get(it["id"])
        if lex and (lex.get("target_sense") or lex.get("meaning_zh") or lex.get("sense")) and (
            (lex.get("target_sense") or lex.get("meaning_zh") or lex.get("sense")) != sense
        ):
            reasons.append("F: 义项与 lexicon 不一致")
        if reasons:
            flags.append({"batch": it["_batch"], "id": it["id"], "headword": it["headword"], "pos": it.get("pos"), "target_sense": sense, "memory_cue": cue, "checks": reasons})
        if it.get("group") in PRIORITY_GROUPS:
            priority.append({"batch": it["_batch"], "id": it["id"], "headword": it["headword"], "group": it.get("group"), "target_sense": sense, "memory_cue": cue})

    OUT.mkdir(parents=True, exist_ok=True)
    report = {
        "generated": date.today().isoformat(),
        "tool": "scripts/qa_triage.py (read-only)",
        "batches_covered": sorted({it["_batch"] for it in items}),
        "batches_skipped_no_manifest": skipped_batches,
        "items_reviewed": len(items),
        "flagged": len(flags),
        "priority_group_items": len(priority),
        "flags": flags,
        "priority_review": priority,
    }
    (OUT / "triage.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

    lines = [
        "# 视觉扩充 QA 预审分诊报告",
        "",
        f"- 生成：{report['generated']}（scripts/qa_triage.py，只读预审，不替代人工语义 QA）",
        f"- 覆盖批次：{len(report['batches_covered'])} 个（{', '.join(report['batches_covered'])}）",
        f"- 覆盖词条：{len(items)}；跳过（未渲染）：{len(skipped_batches)} 批 {skipped_batches}",
        f"- 触发标记：{len(flags)} 条；优先复核组（抽象/易混）：{len(priority)} 条",
        "",
        "## 标记明细",
        "",
        "| 批次 | 词 | 义项 | 线索 | 触发项 |",
        "| --- | --- | --- | --- | --- |",
    ]
    for f in flags:
        lines.append(f"| {f['batch']} | {f['headword']} | {f['target_sense']} | {f['memory_cue']} | {'; '.join(f['checks'])} |")
    lines += ["", "## 优先人工复核清单（抽象/易混组）", ""]
    for p in priority:
        lines.append(f"- [{p['batch']}] {p['headword']}（{p['group']}）— {p['target_sense']} ← {p['memory_cue']}")
    (OUT / "TRIAGE-REPORT.md").write_text("\n".join(lines) + "\n", encoding="utf-8")

    print(json.dumps({
        "items_reviewed": len(items),
        "flagged": len(flags),
        "priority_review": len(priority),
        "skipped_batches": skipped_batches,
        "out": str(OUT),
    }, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
