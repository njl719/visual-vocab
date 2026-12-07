"""为全部 6,529 词建立稳定 ID → 发音文件的映射（id 键控，一次生成）。

读取 words.master.json（ID↔词头）、APKG Audio 字段（HTML <audio> 标签，
含词典来源与口音）与媒体清单反查（原始文件名 → unpacked 内数字文件名），
产出 .local/redbook-2027/audio-map.json：
  { "<id>": { "uk": "<stored>", "us": "<stored>" }, ... }

应用侧由 /local/audio/<id>/<kind> 路由按需取文件（见 vite.config.ts）。
运行：python -I scripts/build_audio_map.py
"""
from __future__ import annotations

import json
import re
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / ".local"
RED = BASE / "redbook-2027"
DB = RED / "unpacked-native/collection.anki21b"
MASTER = RED / "words.master.json"
MEDIA_INDEX = RED / "media-index.json"
OUT = RED / "audio-map.json"
AUDIO_PREFERENCE = ["oxford", "cambridge", "webster", ""]


def parse_audio_sources(raw: str) -> dict[str, list[tuple[int, str]]]:
    out: dict[str, list[tuple[int, str]]] = {}
    for tag in re.findall(r"<audio\b[^>]*>", raw or "", flags=re.I):
        accent_m = re.search(r'data-dictionary-accent="([a-z]+)"', tag, flags=re.I)
        src_m = re.search(r'src="([^"]+)"', tag, flags=re.I)
        source_m = re.search(r'data-dictionary-source="([a-z]+)"', tag, flags=re.I)
        aria_m = re.search(r'aria-label="([^"]+)"', tag, flags=re.I)
        if not src_m:
            continue
        aria = aria_m.group(1) if aria_m else ""
        if accent_m:
            accent = accent_m.group(1).lower()
        elif "美式" in aria or "美音" in aria:
            accent = "us"
        elif "英式" in aria or "英音" in aria:
            accent = "uk"
        else:
            accent = "uk"

        if source_m:
            source = source_m.group(1).lower()
        elif "牛津" in aria:
            source = "oxford"
        elif "剑桥" in aria:
            source = "cambridge"
        elif "韦氏" in aria:
            source = "webster"
        else:
            source = ""
        rank = AUDIO_PREFERENCE.index(source) if source in AUDIO_PREFERENCE else len(AUDIO_PREFERENCE)
        out.setdefault(accent, []).append((rank, src_m.group(1)))
    return {a: [s for _, s in sorted(v)] for a, v in out.items()}


def main() -> int:
    master = json.loads(MASTER.read_text(encoding="utf-8"))
    media_index = json.loads(MEDIA_INDEX.read_text(encoding="utf-8"))["media"]
    media_by_original = {original: stored for stored, original in media_index.items()}
    unpacked = RED / "unpacked"

    con = sqlite3.connect(f"file:{DB.as_posix()}?mode=ro", uri=True)
    models = json.loads(con.execute("SELECT models FROM col").fetchone()[0])
    primary_model = next(m for m in models.values() if "词汇" in m.get("name", "") and "Audio" in [f["name"] for f in m.get("flds", [])] and "合并" not in m.get("name", ""))
    merged_models = [m for m in models.values() if "合并" in m.get("name", "") and "Audio" in [f["name"] for f in m.get("flds", [])]]

    by_word: dict[str, tuple[list[str], dict[str, int]]] = {}
    for model in [primary_model, *merged_models]:
        ix = {n: i for i, n in enumerate([f["name"] for f in model["flds"]])}
        if "Word" not in ix or "Audio" not in ix:
            continue
        mid = int(next(k for k, v in models.items() if v is model))
        rows = con.execute("SELECT flds FROM notes WHERE mid=?", (mid,)).fetchall()
        for r in rows:
            parts = r[0].split("\x1f")
            key = parts[ix["Word"]].strip().casefold()
            if key not in by_word:
                by_word[key] = (parts, ix)
    con.close()

    audio_map: dict[str, dict[str, str]] = {}
    missing_word = 0
    for entry in master:
        wid, hw = entry["id"], entry["headword"]
        hit = by_word.get(hw.casefold())
        if not hit:
            missing_word += 1
            continue
        row, ix = hit
        resolved: dict[str, str] = {}
        for accent, srcs in parse_audio_sources(row[ix["Audio"]]).items():
            for s in srcs:
                stored = media_by_original.get(s)
                if stored and (unpacked / stored).exists():
                    resolved[accent] = stored
                    break
        if resolved:
            audio_map[wid] = resolved

    OUT.write_text(json.dumps(audio_map, ensure_ascii=False, indent=2), encoding="utf-8")
    uk = sum(1 for v in audio_map.values() if "uk" in v)
    us = sum(1 for v in audio_map.values() if "us" in v)
    print(json.dumps({
        "master_words": len(master),
        "audio_mapped": len(audio_map),
        "with_uk": uk,
        "with_us": us,
        "missing_note": missing_word,
        "out": str(OUT),
    }, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
