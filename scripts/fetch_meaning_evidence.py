"""为缺义项复核队列批量抓取词典证据（Free Dictionary API，无密钥）。

读取 .local/visual-expansion/meaning-review-queue.json 的词头（支持 a/an、okay/OK
这类组合词头的拆分查询），把每个词的词性与英文释义抓取到
.local/visual-expansion/qa-triage/meaning-evidence.json。
只抓证据、不改词库；中文义项提案由执行者结合证据人工/模型复核后另出提案文件。

运行：python -I scripts/fetch_meaning_evidence.py
"""
from __future__ import annotations

import json
import re
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / ".local/visual-expansion"
QUEUE = BASE / "meaning-review-queue.json"
OUT = BASE / "qa-triage/meaning-evidence.json"
API = "https://api.dictionaryapi.dev/api/v2/entries/en/{word}"


def query_terms(headword: str) -> list[str]:
    """a/an → [a, an]；okay/OK → [okay, OK]；其余小写整体。"""
    parts = re.split(r"[/，,]", headword.strip())
    return [p.strip() for p in parts if p.strip()]


def fetch(word: str) -> dict:
    url = API.format(word=word.lower())
    req = urllib.request.Request(url, headers={"User-Agent": "visual-vocab-research/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=15) as res:
            data = json.loads(res.read().decode("utf-8"))
        entries = []
        for e in data if isinstance(data, list) else []:
            entries.append({
                "pos": e.get("partOfSpeech"),
                "definitions": [
                    d.get("definition")
                    for m in e.get("meanings", [])[:2]
                    for d in m.get("definitions", [])[:2]
                ][:3],
            })
        return {"ok": True, "entries": entries}
    except Exception as exc:  # noqa: BLE001 — 单词失败不应中断批处理
        return {"ok": False, "error": str(exc)[:120]}


def main() -> int:
    queue = json.loads(QUEUE.read_text(encoding="utf-8"))
    out = {"generated_source": "api.dictionaryapi.dev", "words": {}}
    for it in queue:
        hw = it["headword"]
        terms = query_terms(hw)
        out["words"][it["id"]] = {
            "headword": hw,
            "queued_pos": it["pos"],
            "queries": {t: fetch(t) for t in terms},
        }
        time.sleep(0.4)  # 对公共 API 温和限速
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    ok = sum(1 for w in out["words"].values() if any(q["ok"] for q in w["queries"].values()))
    print(json.dumps({"words": len(out["words"]), "with_evidence": ok, "out": str(OUT)}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
