from __future__ import annotations
import argparse, hashlib, json, shutil
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
PACK=ROOT/".local/image-audit/generated/20261105/exact-duplicate-replacements-v1"
LEDGER=ROOT/".local/visual-expansion/consensus-ledger.json"
BACKUP=ROOT/".local/image-audit/review/20261105/ledger-backup/consensus-ledger.before-exact-duplicate-v1.json"
REPORT=PACK/"activation-report.json"

def sha(path:Path)->str:
    return hashlib.sha256(path.read_bytes()).hexdigest()

def main(apply:bool)->dict:
    manifest=json.loads((PACK/"manifest.json").read_text(encoding="utf-8"))
    ledger=json.loads(LEDGER.read_text(encoding="utf-8")) if LEDGER.exists() else {}
    items=manifest.get("items",[])
    ids=[x["id"] for x in items]
    if len(ids)!=len(set(ids)) or not items:
        raise ValueError("empty package or duplicate stable IDs")

    active_hashes=set()
    for wid,entry in ledger.items():
        p=ROOT/entry["image"]
        if not p.is_file():
            raise FileNotFoundError(f"existing ledger asset missing: {wid} -> {p}")
        active_hashes.add(sha(p))

    additions={}
    already_applied=0
    for it in items:
        wid=it["id"]
        asset=ROOT/it["newAsset"]
        original=ROOT/it["originalImage"]
        if not asset.is_file() or not original.is_file():
            raise FileNotFoundError((it["word"],asset,original))
        digest=sha(asset)
        if digest!=it["sha256"]:
            raise ValueError(f"{it['word']}: generated asset hash mismatch")
        if asset.read_bytes()[:4]!=b"RIFF" or asset.read_bytes()[8:12]!=b"WEBP":
            raise ValueError(f"{it['word']}: asset is not a WebP file")
        if sha(original)!=it["originalSha256"]:
            raise ValueError(f"{it['word']}: original SVG changed since duplicate audit")
        if not it.get("newMemoryCueZh") or not it.get("targetSense"):
            raise ValueError(f"{it['word']}: missing target sense or memory cue")

        if wid in ledger:
            current=ledger[wid]
            if current.get("image")!=it["newAsset"] or current.get("memory_cue")!=it["newMemoryCueZh"]:
                raise ValueError(f"refusing to overwrite a different existing consensus entry: {wid}")
            already_applied+=1
            continue
        if digest in active_hashes:
            raise ValueError(f"{it['word']}: generated asset duplicates an already active image")
        additions[wid]={
            "image":it["newAsset"],
            "memory_cue":it["newMemoryCueZh"],
            "packId":manifest["packId"],
            "agreedBy":["chatgpt-visual-review","local-asset-integrity-check"],
            "userRule":"user-authorized replacement after word-specific visual and semantic review (2026-11-05)",
            "date":"2026-11-05",
            "reviewStatus":"approved_visual_semantic",
            "originalDuplicateSha256":it["originalSha256"],
        }
        active_hashes.add(digest)

    updated=dict(ledger)
    updated.update(additions)
    report={
        "packId":manifest["packId"],
        "validated":len(items),
        "alreadyApplied":already_applied,
        "applied":len(additions) if apply else 0,
        "ledgerBefore":len(ledger),
        "ledgerAfter":len(updated) if apply else len(ledger),
        "words":[x["word"] for x in items],
        "uniqueNewAssets":len({x["sha256"] for x in items}),
        "allOriginalDuplicateHashesVerified":True,
        "allWebpHashesVerified":True,
        "status":"applied" if apply else "dry_run_pass",
    }
    if apply:
        BACKUP.parent.mkdir(parents=True,exist_ok=True)
        if not BACKUP.exists():
            shutil.copy2(LEDGER,BACKUP)
        tmp=LEDGER.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(updated,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        tmp.replace(LEDGER)
        REPORT.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    return report

if __name__=="__main__":
    ap=argparse.ArgumentParser()
    ap.add_argument("--apply",action="store_true")
    args=ap.parse_args()
    result=main(args.apply)
    print(json.dumps(result,ensure_ascii=False,indent=2))
