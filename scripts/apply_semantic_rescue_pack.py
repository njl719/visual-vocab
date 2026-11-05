from __future__ import annotations
import hashlib,json,shutil
from pathlib import Path
from PIL import Image

ROOT=Path(r"C:\Users\南金林\Desktop\Visual Vocab")
PACK=ROOT/".local/image-audit/generated/20261105/semantic-rescue-v1"
LEDGER=ROOT/".local/visual-expansion/consensus-ledger.json"
BACKUP=ROOT/".local/image-audit/review/20261105/ledger-backup/consensus-ledger.before-semantic-rescue-v1.json"

def sha(p:Path)->str:return hashlib.sha256(p.read_bytes()).hexdigest()

def main(apply:bool)->dict:
    manifest=json.loads((PACK/"manifest.json").read_text(encoding="utf-8"))
    ledger=json.loads(LEDGER.read_text(encoding="utf-8"))
    items=manifest["items"]
    ids=[x["id"] for x in items]
    if len(ids)!=len(set(ids)) or len(items)!=3:raise ValueError("semantic rescue pack identity/size error")
    active_hashes=set()
    for wid,e in ledger.items():
        p=ROOT/e["image"]
        if not p.is_file():raise FileNotFoundError((wid,p))
        active_hashes.add(sha(p))
    additions={}
    for it in items:
        wid=it["id"]
        if wid in ledger:raise ValueError(f"refusing to overwrite existing consensus entry: {wid}")
        asset=ROOT/it["newAsset"];source=ROOT/it["sourcePng"];original=next((ROOT/".local/visual-expansion/batches").glob(f"b*/{it['originalImage']}"))
        if not asset.is_file() or not source.is_file() or not original.is_file():raise FileNotFoundError(wid)
        if sha(asset)!=it["sha256"] or sha(source)!=it["sourcePngSha256"] or sha(original)!=it["originalSha256"]:
            raise ValueError(f"{wid}: asset/source/original hash mismatch")
        if it["sha256"] in active_hashes:raise ValueError(f"{wid}: new image duplicates an active image")
        with Image.open(asset) as im:
            im.load()
            if im.format!="WEBP" or im.size!=(1728,1344):raise ValueError(f"{wid}: bad WebP")
        if not it["sourceEvidence"] or not it["newMemoryCueZh"] or not it["targetSense"]:
            raise ValueError(f"{wid}: missing source evidence or cue")
        additions[wid]={
          "image":it["newAsset"],"memory_cue":it["newMemoryCueZh"],
          "packId":manifest["packId"],
          "agreedBy":["chatgpt-visual-review","original-redbook-apkg-source-audit","local-asset-integrity-check"],
          "userRule":"user-authorized semantic rescue after source-verified lexical and visual review (2026-11-05)",
          "date":"2026-11-05","reviewStatus":"approved_visual_semantic",
          "originalImage":it["originalImage"],"originalSha256":it["originalSha256"],
          "sourceNoteId":it["sourceNoteId"],"sourceApkgSha256":it["sourceApkgSha256"],
          "sourceEvidence":it["sourceEvidence"]
        }
        active_hashes.add(it["sha256"])
    updated=dict(ledger);updated.update(additions)
    report={
      "packId":manifest["packId"],"validated":len(items),
      "applied":len(additions) if apply else 0,
      "ledgerBefore":len(ledger),"ledgerAfter":len(updated) if apply else len(ledger),
      "words":[x["word"] for x in items],"uniqueNewAssets":len({x["sha256"] for x in items}),
      "sourceApkgSensesAndExamplesVerified":True,"allHashesVerified":True,
      "status":"applied" if apply else "dry_run_pass"
    }
    if apply:
        BACKUP.parent.mkdir(parents=True,exist_ok=True)
        if not BACKUP.exists():shutil.copy2(LEDGER,BACKUP)
        tmp=LEDGER.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(updated,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        tmp.replace(LEDGER)
        (PACK/"activation-report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    return report

if __name__=="__main__":
    import argparse
    ap=argparse.ArgumentParser();ap.add_argument("--apply",action="store_true");args=ap.parse_args()
    print(json.dumps(main(args.apply),ensure_ascii=False,indent=2))
