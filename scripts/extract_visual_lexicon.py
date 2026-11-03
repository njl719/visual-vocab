from __future__ import annotations
import html, json, re, sqlite3
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PRIVATE = ROOT / ".local" / "redbook-2027"
DB = PRIVATE / "unpacked-native" / "collection.anki21b"
MASTER = PRIVATE / "words.master.json"
OUT = ROOT / ".local" / "visual-expansion" / "lexicon.json"

class Text(HTMLParser):
    def __init__(self):
        super().__init__(); self.parts = []
    def handle_data(self, data):
        if data.strip(): self.parts.append(data.strip())

def extract_senses(raw: str) -> list[str]:
    parser = Text(); parser.feed(html.unescape(raw or ""))
    plain = " ".join(parser.parts)
    found = re.findall(r"(?:n\.|v\.|adj\.|adv\.|prep\.|conj\.|pron\.|num\.|int\.)\s*([^0-9]{2,100}?)\s+\d+\s*次", plain)
    result = []
    for value in found:
        value = " ".join(value.split()).strip(" ;；。")
        if value and value not in result: result.append(value)
    return result

def main():
    master = json.loads(MASTER.read_text(encoding="utf-8"))
    con = sqlite3.connect(f"file:{DB.as_posix()}?mode=ro", uri=True)
    try:
        models = json.loads(con.execute("SELECT models FROM col").fetchone()[0])
        model_id, model = next((mid, m) for mid, m in models.items()
            if "Word" in [f["name"] for f in m.get("flds", [])] and "合并" not in m.get("name", ""))
        fields = [f["name"] for f in model["flds"]]; ix = {name:i for i,name in enumerate(fields)}
        rows = con.execute("SELECT flds FROM notes WHERE mid=?", (int(model_id),)).fetchall()
        source = {}
        for (packed,) in rows:
            values = packed.split("\x1f")
            source[values[ix["Word"]].strip().casefold()] = values[ix["Definition"]]
    finally: con.close()
    output = []
    for entry in master:
        senses = extract_senses(source.get(entry["headword"].casefold(), ""))
        output.append({"id":entry["id"],"headword":entry["headword"],"pos":entry["pos"],
            "book_order":entry["book_order"],"section":entry["section"],"unit":entry["unit"],
            "senses_zh":senses,"meaning_status":"extracted" if senses else "needs_review"})
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(output,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({"words":len(output),"with_senses":sum(bool(x["senses_zh"]) for x in output),
        "without_senses":sum(not x["senses_zh"] for x in output),"output":str(OUT)},ensure_ascii=False,indent=2))
if __name__ == "__main__": main()
