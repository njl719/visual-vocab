#!/usr/bin/env python3
"""
Extract authentic per-sense part-of-speech tags from the local unpacked Redbook 2027
Anki SQLite database (.local/redbook-2027/unpacked-native/collection.anki21b) and align
them 1-to-1 with .local/visual-expansion/index.json senses_zh for all 6,529 words.

Output: .local/redbook-2027/sense-pos-map.json (gitignored, local-only).
"""
from __future__ import annotations

import html
import json
import re
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ANKI_DB = ROOT / ".local" / "redbook-2027" / "unpacked-native" / "collection.anki21b"
MASTER_PATH = ROOT / ".local" / "redbook-2027" / "words.master.json"
EXPANSION_PATH = ROOT / ".local" / "visual-expansion" / "index.json"
OUT_PATH = ROOT / ".local" / "redbook-2027" / "sense-pos-map.json"

SF_MEANING_RE = re.compile(
    r'<span\s+class="sf-meaning"[^>]*>(.*?)</span>\s*(?=</div>|<span|<div|<p|</|$)',
    re.DOTALL | re.IGNORECASE,
)
# More exact balanced match for <span class="sf-meaning">...<span class="sf-pos">...</span>...</span>
SF_MEANING_BLOCK_RE = re.compile(
    r'<span\s+class="sf-meaning"[^>]*>\s*(?:<span\s+class="sf-pos"[^>]*>(.*?)</span>\s*)?(.*?)</span>',
    re.DOTALL | re.IGNORECASE,
)
TAG_RE = re.compile(r"<[^>]+>")
LEADING_POS_LEAK_RE = re.compile(
    r"^[,;，；\s]*((?:(?:n|v|vt|vi|adj|adv|prep|conj|pron|det|art|num|int|interj|aux|modal|abbr|pl|pref|suff|a|ad)\.(?:\s*,\s*)?)+)\s+(.+)$",
    re.IGNORECASE,
)


def clean_html_text(raw: str) -> str:
    txt = TAG_RE.sub(" ", raw or "")
    txt = html.unescape(txt)
    return re.sub(r"\s+", " ", txt).strip()


def norm_key(text: str) -> str:
    s = clean_html_text(text)
    m = LEADING_POS_LEAK_RE.match(s)
    if m:
        s = m.group(2).strip()
    s = s.replace("；", ";").replace("，", ",").replace("（", "(").replace("）", ")")
    return re.sub(r"\s+", "", s).lower()


def clean_sense_text(text: str) -> tuple[str | None, str]:
    s = re.sub(r"\s+", " ", str(text or "")).strip()
    m = LEADING_POS_LEAK_RE.match(s)
    if m:
        leaked_pos = re.sub(r"\s+", " ", m.group(1)).strip().rstrip(",")
        cleaned = m.group(2).strip()
        if cleaned:
            return leaked_pos, cleaned
    return None, s


def extract_anki_senses(fld2: str) -> list[tuple[str, str]]:
    out: list[tuple[str, str]] = []
    for m in SF_MEANING_BLOCK_RE.finditer(fld2):
        pos = clean_html_text(m.group(1) or "")
        zh = clean_html_text(m.group(2) or "")
        if zh:
            out.append((pos, zh))
    return out


def main() -> None:
    if not ANKI_DB.is_file():
        raise FileNotFoundError(f"Missing Anki DB: {ANKI_DB}")
    master = json.loads(MASTER_PATH.read_text(encoding="utf-8"))
    expansion = json.loads(EXPANSION_PATH.read_text(encoding="utf-8"))["words"]
    exp_by_id = {w["id"]: w for w in expansion}

    conn = sqlite3.connect(str(ANKI_DB))
    cur = conn.cursor()
    anki_by_word: dict[str, list[tuple[str, str]]] = {}
    for sfld, flds in cur.execute("SELECT sfld, flds FROM notes"):
        parts = flds.split("\x1f")
        if len(parts) < 3:
            continue
        key = str(sfld or parts[0]).strip().lower()
        if not key or key in anki_by_word:
            continue
        parsed = extract_anki_senses(parts[2])
        if parsed:
            anki_by_word[key] = parsed
    conn.close()

    mapping: dict[str, dict] = {}
    multi_pos_words = 0
    leaked_prefixes_cleaned = 0
    matched_senses = 0
    total_senses = 0

    for w in master:
        wid = w["id"]
        default_pos = str(w.get("pos") or "").strip()
        exp = exp_by_id[wid]
        raw_senses = [s for s in (exp.get("senses_zh") or []) if isinstance(s, str) and s.strip()]
        if not raw_senses:
            continue

        hw = str(w["headword"]).strip().lower()
        anki_list = anki_by_word.get(hw)
        if not anki_list:
            # Handle slash/parenthetical variants such as "a/an" or "okay/OK"
            first_variant = re.split(r"[/,(（]", hw)[0].strip()
            anki_list = anki_by_word.get(first_variant) or []

        # Build queue per normalized gloss key to preserve exact order on duplicate glosses
        by_norm: dict[str, list[str]] = {}
        for pos, zh in anki_list:
            if pos:
                by_norm.setdefault(norm_key(zh), []).append(pos)

        pos_list: list[str] = []
        cleaned_senses: list[str] = []
        any_changed = False

        for idx, raw in enumerate(raw_senses):
            total_senses += 1
            leaked_pos, clean_zh = clean_sense_text(raw)
            if leaked_pos:
                leaked_prefixes_cleaned += 1
                any_changed = True
            nk = norm_key(clean_zh)
            chosen_pos = ""
            if nk in by_norm and by_norm[nk]:
                chosen_pos = by_norm[nk].pop(0)
                matched_senses += 1
            elif idx < len(anki_list) and anki_list[idx][0] and norm_key(anki_list[idx][1]) == nk:
                chosen_pos = anki_list[idx][0]
                matched_senses += 1
            elif leaked_pos:
                chosen_pos = leaked_pos
            else:
                # Fallback: inherit default_pos (never fabricate guesses)
                chosen_pos = default_pos

            pos_list.append(chosen_pos)
            cleaned_senses.append(clean_zh)
            if chosen_pos != default_pos:
                any_changed = True

        distinct_pos = {p for p in pos_list if p}
        if len(distinct_pos) >= 2:
            multi_pos_words += 1

        if any_changed:
            mapping[wid] = {
                "sensePos": pos_list,
                "senses": cleaned_senses,
            }

    payload = {
        "schemaVersion": 1,
        "totalMasterWords": len(master),
        "ankiNotesParsed": len(anki_by_word),
        "wordsWithOverrides": len(mapping),
        "multiPosWords": multi_pos_words,
        "leakedPrefixesCleaned": leaked_prefixes_cleaned,
        "matchedSenses": matched_senses,
        "totalSenses": total_senses,
        "items": mapping,
    }
    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    summary = {k: v for k, v in payload.items() if k != "items"}
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    for probe in ["rb27-objective-5", "rb27-present-1055", "rb27-bear-2159", "rb27-chip-1022", "rb27-state-1329", "rb27-cent-2538"]:
        print(probe, "->", mapping.get(probe))


if __name__ == "__main__":
    main()
