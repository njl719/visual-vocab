from __future__ import annotations

import hashlib
import json
import re
import sqlite3
from collections import Counter
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
PRIVATE = ROOT / ".local/redbook-2027"
SOURCE = PRIVATE / "source/2027-RedBook-Full-Unified-Inline-Examples-20261024.apkg"
DATABASE = PRIVATE / "unpacked-native/collection.anki21b"
MASTER = PRIVATE / "words.master.json"
SAMPLE = PRIVATE / "words.sample-100.json"
EXPECTED_SHA256 = "fb1756f2c37dc332b1a5bf7f015d969297be2976db6d3aca8869091e8f91ee58"
EXPECTED_NOTE_COUNT = 6529

GROUPS = {
    "concrete_noun": [
        "artifact", "audience", "bacteria", "balloon", "boundary", "campus",
        "candidate", "carbon", "cargo", "ceremony", "climate", "colleague",
        "commodity", "companion", "corporation", "creature", "device",
        "document", "equipment", "fabric",
    ],
    "action_verb": [
        "abandon", "absorb", "accelerate", "accommodate", "accomplish",
        "accumulate", "adapt", "administer", "adopt", "advance", "advocate",
        "allocate", "alter", "amplify", "analyze", "anticipate", "appreciate",
        "approach", "arise", "assemble",
    ],
    "attribute": [
        "abundant", "accurate", "adequate", "adverse", "apparent",
        "appropriate", "artificial", "available", "aware", "beneficial",
        "broad", "capable", "cautious", "certain", "coherent", "complex",
        "considerable", "consistent", "crucial", "distinct",
    ],
    "abstract": [
        "ability", "ambition", "analysis", "anxiety", "assumption", "attitude",
        "authority", "capacity", "concept", "concern", "confidence",
        "consequence", "context", "culture", "demand", "evidence", "factor",
        "impact", "innovation", "institution",
    ],
    "confusable_or_polysemy": [
        "object", "subject", "present", "conduct", "content", "conflict",
        "contract", "address", "account", "affect", "alternate", "bear",
        "charge", "claim", "decline", "figure", "issue", "maintain",
        "reserve", "sanction",
    ],
}

MEANINGS = {
    "artifact": "文物；人工制品", "audience": "观众；听众", "bacteria": "细菌",
    "balloon": "气球", "boundary": "边界；界限", "campus": "校园",
    "candidate": "候选人；考生", "carbon": "碳", "cargo": "货物",
    "ceremony": "仪式；典礼", "climate": "气候", "colleague": "同事",
    "commodity": "商品；日用品", "companion": "同伴；伴侣",
    "corporation": "公司；法人团体", "creature": "生物；动物",
    "device": "装置；设备", "document": "文件；文献",
    "equipment": "设备；器材", "fabric": "织物；布料",
    "abandon": "放弃；抛弃", "absorb": "吸收；理解", "accelerate": "加速",
    "accommodate": "容纳；适应", "accomplish": "完成；实现",
    "accumulate": "积累；积聚", "adapt": "适应；改编",
    "administer": "管理；施行", "adopt": "采用；收养", "advance": "推进；前进",
    "advocate": "提倡；拥护", "allocate": "分配", "alter": "改变",
    "amplify": "放大；增强", "analyze": "分析", "anticipate": "预期；预料",
    "appreciate": "欣赏；感激；理解", "approach": "接近；处理",
    "arise": "出现；产生", "assemble": "集合；装配",
    "abundant": "丰富的；充裕的", "accurate": "准确的", "adequate": "足够的；适当的",
    "adverse": "不利的；有害的", "apparent": "明显的；表面上的",
    "appropriate": "适当的；恰当的", "artificial": "人工的；人造的",
    "available": "可获得的；有空的", "aware": "意识到的",
    "beneficial": "有益的", "broad": "宽广的；广泛的", "capable": "有能力的",
    "cautious": "谨慎的", "certain": "确定的；某些", "coherent": "连贯的；一致的",
    "complex": "复杂的", "considerable": "相当大的；可观的",
    "consistent": "一致的；持续的", "crucial": "关键的；至关重要的",
    "distinct": "明显不同的；清楚的",
    "ability": "能力", "ambition": "抱负；野心", "analysis": "分析",
    "anxiety": "焦虑；忧虑", "assumption": "假设；设想", "attitude": "态度",
    "authority": "权威；当局", "capacity": "能力；容量", "concept": "概念",
    "concern": "关切；担忧", "confidence": "信心；自信",
    "consequence": "后果；结果", "context": "背景；语境", "culture": "文化",
    "demand": "需求；要求", "evidence": "证据", "factor": "因素",
    "impact": "影响；冲击", "innovation": "创新", "institution": "机构；制度",
    "object": "物体；对象；反对", "subject": "主题；科目；使服从",
    "present": "礼物；当前的；呈现", "conduct": "行为；实施；引导",
    "content": "内容；满足的；使满足", "conflict": "冲突；抵触",
    "contract": "合同；收缩", "address": "地址；处理；称呼",
    "account": "账户；叙述；解释", "affect": "影响；情感",
    "alternate": "交替的；轮流", "bear": "熊；承受；忍受",
    "charge": "费用；指控；收费", "claim": "声称；主张；索赔",
    "decline": "下降；拒绝；衰退", "figure": "数字；人物；认为",
    "issue": "问题；发行；发布", "maintain": "维持；主张",
    "reserve": "储备；预订", "sanction": "制裁；批准",
}

SECTION_PATTERN = re.compile(
    r"^(?P<section>必考词|基础词)\s+Unit\s+(?P<unit>.+?)\s*➫\s*(?P<order>\d+)\s*$"
)
OVERFLOW_PATTERN = re.compile(
    r"^超纲词\s+(?P<unit>[A-Z])\s*➫\s*(?P<order>\d+)\s*$"
)
POS_PATTERN = re.compile(r"(?<![A-Za-z])(n\.|v\.|adj\.|adv\.|prep\.|conj\.|pron\.|num\.|int\.|art\.|aux\.)", re.I)


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(4 * 1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def parse_position(meta: str) -> tuple[str, str, int]:
    match = SECTION_PATTERN.fullmatch(meta.strip())
    if match:
        return match.group("section"), "Unit " + match.group("unit").strip(), int(match.group("order"))
    match = OVERFLOW_PATTERN.fullmatch(meta.strip())
    if match:
        return "超纲词", "Letter " + match.group("unit"), int(match.group("order"))
    raise ValueError(f"unrecognized source position: {meta!r}")


def extract_entries() -> list[dict[str, Any]]:
    if not SOURCE.is_file():
        raise FileNotFoundError(SOURCE)
    actual_hash = sha256_file(SOURCE)
    if actual_hash != EXPECTED_SHA256:
        raise ValueError(f"APKG SHA-256 mismatch: {actual_hash}")
    if not DATABASE.is_file():
        raise FileNotFoundError(DATABASE)

    con = sqlite3.connect(f"file:{DATABASE.as_posix()}?mode=ro", uri=True)
    try:
        integrity = con.execute("PRAGMA quick_check").fetchone()[0]
        if integrity != "ok":
            raise ValueError(f"SQLite integrity check failed: {integrity}")
        models = json.loads(con.execute("SELECT models FROM col").fetchone()[0])
        target = [
            (mid, model) for mid, model in models.items()
            if "Word" in [f["name"] for f in model.get("flds", [])]
            and ("词汇" in model.get("name", "") or "合并词条" in model.get("name", ""))
        ]
        if len(target) != 2:
            raise ValueError(f"expected primary and merged word models, found {len(target)}")
        rows = []
        for model_id, model in target:
            fields = [field["name"] for field in model["flds"]]
            ix = {name: index for index, name in enumerate(fields)}
            model_rows = con.execute(
                "SELECT id, flds FROM notes WHERE mid=? ORDER BY id",
                (int(model_id),),
            ).fetchall()
            rows.extend((note_id, packed, fields) for note_id, packed in model_rows)
        if len(rows) != EXPECTED_NOTE_COUNT + 2:
            raise ValueError(f"expected {EXPECTED_NOTE_COUNT + 2} primary+merged word notes, got {len(rows)}")

        entries = []
        unlocated = []
        seen_order = set()
        seen_words = set()
        for note_id, packed, fields in rows:
            ix = {name: index for index, name in enumerate(fields)}
            values = packed.split("\x1f")
            if len(values) != len(fields):
                raise ValueError(f"note {note_id}: field count mismatch")
            word = values[ix["Word"]].strip()
            if not word:
                raise ValueError(f"note {note_id}: empty Word field")
            try:
                section, unit, order = parse_position(values[ix["Meta"]])
            except ValueError:
                unlocated.append({
                    "note_id": str(note_id),
                    "headword": word,
                    "meta": values[ix["Meta"]],
                    "verification_status": "review_needed",
                })
                continue
            if order in seen_order:
                raise ValueError(f"duplicate source order {order}")
            seen_order.add(order)
            key = " ".join(word.casefold().split())
            if key in seen_words:
                raise ValueError(f"duplicate normalized headword {word!r}")
            seen_words.add(key)

            phonetic = values[ix["Phonetic"]]
            uk = re.search(r"英\s*:\s*(.+?)(?=\s+美\s*:|$)", phonetic)
            us = re.search(r"美\s*:\s*(.+)$", phonetic)
            pos_match = POS_PATTERN.search(values[ix["Definition"]])
            pos = pos_match.group(1).lower() if pos_match else "待核"
            slug = re.sub(r"[^a-z0-9]+", "-", word.casefold()).strip("-") or "word"
            entry = {
                "id": f"rb27-{slug}-{order}",
                "headword": word,
                "lemma": word,
                "pos": pos,
                "section": section,
                "unit": unit,
                "book_order": order,
                "book_page": None,
                "core_meaning_zh": MEANINGS.get(key, ""),
                "source": {
                    "source_id": "RB27-GITHUB-20261024",
                    "source_type": "other",
                    "title": "2027 Redbook GitHub APKG, 2026-10-24 inline-examples release",
                    "locator": f"Anki note {note_id}; Meta: {values[ix['Meta']]}",
                    "url": "https://github.com/CHNragdoll/anki-pipeline/releases/tag/redbook-2027.10.06",
                    "sha256": EXPECTED_SHA256,
                },
                "verification_status": "verified",
                "notes": "Verified against the named GitHub APKG and its internal unit/order metadata; printed-page location is not supplied by this source.",
                "ipa_uk": uk.group(1).strip() if uk else "",
                "ipa_us": us.group(1).strip() if us else "",
            }
            entries.append(entry)

        if len(entries) != EXPECTED_NOTE_COUNT or len(unlocated) != 2:
            raise ValueError(
                f"source note accounting mismatch: located={len(entries)}, "
                f"unlocated={len(unlocated)}, expected {EXPECTED_NOTE_COUNT} located "
                "Redbook words plus two unlocated review-only notes"
            )
        expected_orders = set(range(1, max(seen_order, default=0) + 1))
        missing_orders = sorted(expected_orders - seen_order)
        if missing_orders:
            raise ValueError(
                f"source Meta order has {len(missing_orders)} gaps; "
                f"first missing={missing_orders[:30]}, max={max(seen_order)}"
            )
        (PRIVATE / "words.unlocated-review.json").write_text(
            json.dumps(unlocated, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        return sorted(entries, key=lambda item: item["book_order"])
    finally:
        con.close()


def main() -> int:
    entries = extract_entries()
    by_word = {item["headword"].casefold(): item for item in entries}
    sample = []
    selected = set()
    missing = []
    for group, words in GROUPS.items():
        for word in words:
            entry = by_word.get(word.casefold())
            if entry is None:
                missing.append(word)
                continue
            if word.casefold() in selected:
                raise ValueError(f"sample word appears in multiple groups: {word}")
            selected.add(word.casefold())
            item = dict(entry)
            item["sample_group"] = group
            item["core_meaning_zh"] = MEANINGS[word]
            item["visual_concept"] = f"为 {word} 设计一幅单场景、易辨识、贴近日常生活的原创记忆插画。"
            sample.append(item)
    if missing:
        raise ValueError("sample candidates absent from source: " + ", ".join(missing))
    if len(sample) != 100:
        raise ValueError(f"expected 100 sample words, got {len(sample)}")
    counts = Counter(item["sample_group"] for item in sample)
    if any(counts[group] != 20 for group in GROUPS):
        raise ValueError(f"sample quota failure: {dict(counts)}")

    PRIVATE.mkdir(parents=True, exist_ok=True)
    MASTER.write_text(json.dumps(entries, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    SAMPLE.write_text(json.dumps(sample, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "apkg_sha256": EXPECTED_SHA256,
        "master_count": len(entries),
        "unlocated_review_count": len(json.loads((PRIVATE / "words.unlocated-review.json").read_text(encoding="utf-8"))),
        "sample_count": len(sample),
        "sample_groups": dict(counts),
        "missing_candidates": missing,
        "book_page_policy": "null when the APKG does not provide a reliable printed-page locator",
        "master_path": str(MASTER),
        "sample_path": str(SAMPLE),
    }, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
