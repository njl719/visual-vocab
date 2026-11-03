import argparse, json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LEXICON = ROOT / ".local" / "visual-expansion" / "lexicon.json"
BATCHES = ROOT / ".local" / "visual-expansion" / "batches"

def prepare(start: int, end: int) -> dict:
    if start < 1 or end < start: raise ValueError("invalid inclusive book_order range")
    rows = json.loads(LEXICON.read_text(encoding="utf-8"))
    batch = [r for r in rows if start <= r["book_order"] <= end]
    expected = end - start + 1
    if len(batch) != expected: raise ValueError(f"expected {expected} words, found {len(batch)}")
    if len({r["id"] for r in batch}) != len(batch): raise ValueError("duplicate stable IDs")
    name = f"b{(start-1)//100+1:03d}-{start:04d}-{end:04d}"
    out = BATCHES / name
    out.mkdir(parents=True, exist_ok=True)
    (out / "words.json").write_text(json.dumps(batch, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
    review = [r for r in batch if not r["senses_zh"]]
    (out / "needs-review.json").write_text(json.dumps(review, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
    return {"batch":name,"words":len(batch),"with_senses":len(batch)-len(review),"needs_review":len(review),"output":str(out)}
if __name__ == "__main__":
    p=argparse.ArgumentParser(); p.add_argument("--start",type=int,default=1); p.add_argument("--end",type=int,default=100)
    a=p.parse_args(); print(json.dumps(prepare(a.start,a.end),ensure_ascii=False,indent=2))
