from __future__ import annotations

import html
import json
import re
import sqlite3
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PRIVATE = ROOT / ".local"
RED = PRIVATE / "redbook-2027"
DB = RED / "unpacked-native/collection.anki21b"
SAMPLE = RED / "words.sample-100.json"
IMAGE_DIR = RED / "images"
CATALOG = PRIVATE / "catalog.json"
MEDIA_MAP = PRIVATE / "media-map.json"

GROUP_STYLE = {
    "concrete_noun": ("#dbeafe", "#1d4ed8"),
    "action_verb": ("#dcfce7", "#166534"),
    "attribute": ("#fef3c7", "#92400e"),
    "abstract": ("#ede9fe", "#5b21b6"),
    "confusable_or_polysemy": ("#fce7f3", "#9d174d"),
}
# 源包 Audio 字段里同一口音可能有多个词典来源；按此顺序取第一个可用文件。
AUDIO_PREFERENCE = ["oxford", "cambridge", "webster", ""]
# 源包 Examples 字段无可用例句的词，使用本项目原创例句（不再回查原书）。
ORIGINAL_EXAMPLES = json.loads((RED / "original-examples.json").read_text(encoding="utf-8"))


class TextExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
    def handle_data(self, data):
        self.parts.append(data)
    def text(self, raw: str) -> str:
        self.parts = []
        self.feed(raw or "")
        return " ".join(" ".join(self.parts).split())

def extract_first_example(raw: str) -> tuple[str, str]:
    text = html.unescape(raw or "")
    text = re.sub(r"<br\s*/?>", "\n", text, flags=re.I)
    text = re.sub(r"</(?:p|div|li|tr)>", "\n", text, flags=re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"[ \t\r]+", " ", text)
    text = re.sub(r"\n\s*\n+", "\n", text).strip()
    match = re.search(
        r"(?:^|\n)\s*\d+\s+(.+?)\s*\n\s*翻译\s*(.+?)(?=\n\s*\d+\s+|$)",
        text,
        flags=re.S,
    )
    if not match:
        return "", ""
    en = " ".join(match.group(1).split()).strip()
    zh = " ".join(match.group(2).split()).strip()
    return en[:260], zh[:260]

def parse_audio_sources(raw: str) -> dict[str, list[str]]:
    """解析 Audio 字段 HTML，按口音分组返回 src 文件名（保持出现顺序）。"""
    accents: dict[str, list[str]] = {}
    for tag in re.findall(r"<audio\b[^>]*>", raw or "", flags=re.I):
        accent_m = re.search(r'data-dictionary-accent="([a-z]+)"', tag, flags=re.I)
        src_m = re.search(r'src="([^"]+)"', tag, flags=re.I)
        source_m = re.search(r'data-dictionary-source="([a-z]+)"', tag, flags=re.I)
        if not src_m:
            continue
        accent = (accent_m.group(1) if accent_m else "uk").lower()
        # 声明顺序 + 词典来源共同决定优先级
        source = (source_m.group(1) if source_m else "").lower()
        rank = AUDIO_PREFERENCE.index(source) if source in AUDIO_PREFERENCE else len(AUDIO_PREFERENCE)
        accents.setdefault(accent, []).append((rank, src_m.group(1)))
    return {a: [s for _, s in sorted(v)] for a, v in accents.items()}


def resolve_audio_files(audio_html: str, media_by_original: dict[str, str], unpacked: Path) -> dict[str, str]:
    """把口音 → 原始文件名解析为口音 → unpacked 内数字文件名。"""
    by_accent = parse_audio_sources(audio_html)
    out: dict[str, str] = {}
    for accent, srcs in by_accent.items():
        for src in srcs:
            stored = media_by_original.get(src)
            if stored and (unpacked / stored).exists():
                out[accent] = stored
                break
    return out


def write_svg(path: Path, word: str, meaning: str, emoji: str, group: str) -> None:
    # 故意不把词头或释义印进图片：看图回忆题型的答案不能出现在图上。
    bg, _ink = GROUP_STYLE[group]
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{bg}"/><stop offset="1" stop-color="#ffffff"/></linearGradient></defs>
<rect width="640" height="480" rx="42" fill="url(#g)"/>
<circle cx="320" cy="240" r="150" fill="#ffffff" opacity=".72"/>
<circle cx="320" cy="240" r="134" fill="{bg}" opacity=".55"/>
<text x="320" y="292" text-anchor="middle" font-size="176" font-family="Segoe UI Emoji, Apple Color Emoji, Noto Color Emoji, sans-serif">{emoji}</text>
</svg>'''
    path.write_text(svg, encoding="utf-8")

def main() -> int:
    sample = json.loads(SAMPLE.read_text(encoding="utf-8"))
    if len(sample) != 100:
        raise ValueError(f"expected 100 words, got {len(sample)}")
    IMAGE_DIR.mkdir(parents=True, exist_ok=True)

    con = sqlite3.connect(f"file:{DB.as_posix()}?mode=ro", uri=True)
    try:
        models = json.loads(con.execute("SELECT models FROM col").fetchone()[0])
        model = next(m for m in models.values() if "词汇" in m.get("name", "") and "Word" in [f["name"] for f in m.get("flds", [])] and "合并" not in m.get("name", ""))
        fields = [f["name"] for f in model["flds"]]
        ix = {name: i for i, name in enumerate(fields)}
        rows = con.execute("SELECT flds FROM notes WHERE mid=?",(int(next(k for k,v in models.items() if v is model)),)).fetchall()
        by_word = {r[0].split("\x1f")[ix["Word"]].strip().casefold(): r[0].split("\x1f") for r in rows}
    finally:
        con.close()

    catalog_words = []
    media_map = {}
    media_index = json.loads((RED / "media-index.json").read_text(encoding="utf-8"))["media"]
    media_by_original = {original: stored for stored, original in media_index.items()}
    unpacked = RED / "unpacked"
    audio_count = 0
    original_example_count = 0
    for seq, entry in enumerate(sample, start=1):
        word = entry["headword"]
        emoji = "?"
        image_rel = f"redbook-2027/images/{seq:03d}.svg"
        image_path = RED / "images" / f"{seq:03d}.svg"
        # Preserve the richer scene illustration generated by scene_illustrations.py.
        # The emoji plate is only a bootstrap fallback when no image exists yet.
        if not image_path.exists():
            write_svg(image_path, word, entry["core_meaning_zh"], emoji, entry["sample_group"])
        fields_row = by_word.get(word.casefold())
        sentence, translation = ("", "")
        if fields_row:
            sentence, translation = extract_first_example(fields_row[ix["Examples"]])
        if not sentence and word.casefold() in ORIGINAL_EXAMPLES:
            sentence, translation = ORIGINAL_EXAMPLES[word.casefold()]
            original_example_count += 1
        audio: dict[str, str] = {}
        if fields_row:
            audio = resolve_audio_files(fields_row[ix["Audio"]], media_by_original, unpacked)
        catalog_words.append({
            "id": entry["id"],
            "seq": seq,
            "word": word,
            "meaning": f"{entry['pos']} · {entry['core_meaning_zh']}",
            "phonetic": " ".join(x for x in (entry.get("ipa_uk", ""), entry.get("ipa_us", "")) if x),
            "sentence": sentence,
            "translation": translation,
            "hint": f"{entry['section']} · {entry['unit']} · 词库顺序 {entry['book_order']}。视觉类别：{entry['sample_group']}。图片为第一轮记忆图标，后续将升级为完整场景插画。",
            "image": f"/local/media/image/{seq}",
            "uk": f"/local/media/uk/{seq}" if "uk" in audio else None,
            "us": f"/local/media/us/{seq}" if "us" in audio else None,
            "sentenceAudio": None,
        })
        media_entry = {"image": image_rel}
        if "uk" in audio:
            media_entry["uk"] = f"redbook-2027/unpacked/{audio['uk']}"
        if "us" in audio:
            media_entry["us"] = f"redbook-2027/unpacked/{audio['us']}"
        media_map[str(seq)] = media_entry
        if audio:
            audio_count += 1

    CATALOG.write_text(json.dumps({
        "id": "redbook-2027-sample-100",
        "name": "2027 红宝书 · 看图记词 100 词样板",
        "words": catalog_words,
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    MEDIA_MAP.write_text(json.dumps(media_map, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "catalog_count": len(catalog_words),
        "image_count": len(media_map),
        "with_examples": sum(bool(w["sentence"]) for w in catalog_words),
        "original_examples": original_example_count,
        "with_word_audio": audio_count,
        "image_style": "original semantic scene SVG v2; preserve generated artwork on catalog rebuild",
        "catalog": str(CATALOG),
        "media_map": str(MEDIA_MAP),
    }, ensure_ascii=False, indent=2))
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
