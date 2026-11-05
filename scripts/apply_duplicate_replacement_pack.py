from __future__ import annotations
import argparse, hashlib, json, shutil
from pathlib import Path
from PIL import Image

ROOT=Path(r"C:\Users\南金林\Desktop\Visual Vocab")
QUEUE_PATH=ROOT/".local/image-audit/review/20261105/exact-duplicate-replacement-queue.json"
LEDGER_PATH=ROOT/".local/visual-expansion/consensus-ledger.json"
BACKUP_DIR=ROOT/".local/image-audit/review/20261105/ledger-backup"

def sha(path:Path)->str:
    return hashlib.sha256(path.read_bytes()).hexdigest()

def main(pack_dir:Path, apply:bool)->dict:
    pack_dir=pack_dir.resolve()
    manifest=json.loads((pack_dir/"manifest.json").read_text(encoding="utf-8"))
    queue=json.loads(QUEUE_PATH.read_text(encoding="utf-8"))["items"]
    qmap={x["id"]:x for x in queue}
    ledger=json.loads(LEDGER_PATH.read_text(encoding="utf-8"))
    items=manifest.get("items",[])
    ids=[x["id"] for x in items]
    if not items or len(ids)!=len(set(ids)):
        raise ValueError("empty pack or duplicate stable IDs")

    active_hashes=set()
    for wid,entry in ledger.items():
        p=ROOT/entry["image"]
        if not p.is_file():
            raise FileNotFoundError(f"existing ledger asset missing: {wid} -> {p}")
        active_hashes.add(sha(p))

    additions={}
    for it in items:
        wid=it["id"]
        q=qmap.get(wid)
        if not q:
            raise ValueError(f"{wid}: not present in frozen exact-duplicate queue")
        if wid in ledger:
            raise ValueError(f"refusing to overwrite existing consensus entry: {wid}")
        if it["word"]!=q["word"] or it["bookOrder"]!=q["book_order"]:
            raise ValueError(f"{wid}: lexical identity mismatch")
        if it["originalImage"]!=q["image"] or it["originalSha256"]!=q["original_sha256"]:
            raise ValueError(f"{wid}: original duplicate source mismatch")
        if it["duplicateWith"]!=q["duplicate_with"]:
            raise ValueError(f"{wid}: duplicate relation mismatch")
        asset=ROOT/it["newAsset"]
        original=ROOT/it["originalImage"]
        source=ROOT/it["sourcePng"]
        if not asset.is_file() or not original.is_file() or not source.is_file():
            raise FileNotFoundError((it["word"],asset,original,source))
        if sha(asset)!=it["sha256"]:
            raise ValueError(f"{it['word']}: generated asset hash mismatch")
        if sha(source)!=it["sourcePngSha256"]:
            raise ValueError(f"{it['word']}: source PNG hash mismatch")
        if sha(original)!=it["originalSha256"]:
            raise ValueError(f"{it['word']}: original SVG changed since duplicate audit")
        if it["sha256"] in active_hashes:
            raise ValueError(f"{it['word']}: generated asset duplicates an already active image")
        with Image.open(asset) as im:
            im.load()
            if im.format!="WEBP" or im.size!=(1728,1344):
                raise ValueError(f"{it['word']}: invalid WebP dimensions/format {im.format} {im.size}")
        if not it.get("newMemoryCueZh") or not it.get("targetSense"):
            raise ValueError(f"{it['word']}: missing target sense or memory cue")
        if it.get("reviewStatus")!="approved_visual_semantic":
            raise ValueError(f"{it['word']}: not approved for activation")
        additions[wid]={
            "image":it["newAsset"],
            "memory_cue":it["newMemoryCueZh"],
            "packId":manifest["packId"],
            "agreedBy":["chatgpt-visual-review","local-asset-integrity-check"],
            "userRule":"user-authorized exact-duplicate replacement after word-specific visual and semantic review (2026-11-05)",
            "date":"2026-11-05",
            "reviewStatus":"approved_visual_semantic",
            "originalDuplicateSha256":it["originalSha256"],
        }
        active_hashes.add(it["sha256"])

    updated=dict(ledger)
    updated.update(additions)
    report={
        "packId":manifest["packId"],"validated":len(items),
        "applied":len(additions) if apply else 0,
        "ledgerBefore":len(ledger),
        "ledgerAfter":len(updated) if apply else len(ledger),
        "words":[x["word"] for x in items],
        "uniqueNewAssets":len({x["sha256"] for x in items}),
        "allQueueIdentitiesVerified":True,
        "allOriginalDuplicateHashesVerified":True,
        "allSourceAndWebpHashesVerified":True,
        "status":"applied" if apply else "dry_run_pass",
    }
    if apply:
        BACKUP_DIR.mkdir(parents=True,exist_ok=True)
        backup=BACKUP_DIR/f"consensus-ledger.before-{manifest['packId']}.json"
        if not backup.exists():
            shutil.copy2(LEDGER_PATH,backup)
        tmp=LEDGER_PATH.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(updated,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        tmp.replace(LEDGER_PATH)
        (pack_dir/"activation-report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    return report

if __name__=="__main__":
    ap=argparse.ArgumentParser()
    ap.add_argument("--pack-dir",required=True)
    ap.add_argument("--apply",action="store_true")
    args=ap.parse_args()
    result=main(Path(args.pack_dir),args.apply)
    print(json.dumps(result,ensure_ascii=False,indent=2))
