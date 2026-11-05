from __future__ import annotations
import argparse,json,shutil
from pathlib import Path

ROOT=Path(r"C:\Users\南金林\Desktop\Visual Vocab")
PRIVATE=ROOT/".local/visual-expansion"
BATCHES=PRIVATE/"batches"
LEXICON=PRIVATE/"lexicon.json"
PACK=ROOT/".local/image-audit/generated/20261105/semantic-rescue-v1/manifest.json"
BACKUP=ROOT/".local/image-audit/review/20261105/cue-integrity-backup"

def atomic_json(path:Path,value):
    tmp=path.with_suffix(path.suffix+".tmp")
    tmp.write_text(json.dumps(value,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    tmp.replace(path)

def backup(path:Path):
    target=BACKUP/path.relative_to(ROOT)
    target.parent.mkdir(parents=True,exist_ok=True)
    if not target.exists():shutil.copy2(path,target)

def main(apply:bool)->dict:
    pack=json.loads(PACK.read_text(encoding="utf-8"))
    corrections={x["id"]:x for x in pack["items"]}
    lex=json.loads(LEXICON.read_text(encoding="utf-8"))
    lex_by_id={x["id"]:x for x in lex}
    if len(lex_by_id)!=len(lex):raise ValueError("duplicate IDs in lexicon")
    for wid,it in corrections.items():
        row=lex_by_id.get(wid)
        if not row or row["headword"].casefold()!=it["word"] or row["book_order"]!=it["bookOrder"]:
            raise ValueError(f"{wid}: lexicon identity mismatch")

    updates=[]
    pending={}
    changes={"design_cues_synced":0,"semantic_records_repaired":0,"batches_changed":0}
    seen=set()
    for batch in sorted(p for p in BATCHES.glob("b*") if p.is_dir()):
        wp=batch/"words.json";dp=batch/"scene-design.json";mp=batch/"scene-manifest.json"
        words=json.loads(wp.read_text(encoding="utf-8"))
        design=json.loads(dp.read_text(encoding="utf-8"))
        manifest=json.loads(mp.read_text(encoding="utf-8"))
        wmap={x["id"]:x for x in words}
        imap={x["id"]:x for x in manifest.get("items",[])}
        if set(wmap)!=set(imap):raise ValueError(f"{batch.name}: words/manifest stable ID mismatch")
        dscenes=design.get("scenes",{})
        if set(dscenes)!={x["headword"].casefold() for x in words}:
            raise ValueError(f"{batch.name}: scene coverage mismatch")
        design_changed=manifest_changed=words_changed=False
        for wid,row in wmap.items():
            item=imap[wid];word=row["headword"].casefold();scene=dscenes[word]
            if item["headword"].casefold()!=word or item["book_order"]!=row["book_order"]:
                raise ValueError(f"{batch.name}/{word}: stable identity mismatch")
            correction=corrections.get(wid)
            if correction:
                if correction["word"]!=word:raise ValueError(f"{wid}: correction word mismatch")
                item["pos"]=correction["pos"]
                item["target_sense"]=correction["targetSense"]
                item["memory_cue"]=correction["newMemoryCueZh"]
                row["pos"]=correction["pos"]
                row["senses_zh"]=correction["sensesZh"]
                lex_by_id[wid]["pos"]=correction["pos"]
                lex_by_id[wid]["senses_zh"]=correction["sensesZh"]
                lex_by_id[wid]["meaning_evidence"]=correction["sourceEvidence"]
                manifest_changed=words_changed=True
                changes["semantic_records_repaired"]+=1
                seen.add(wid)
            cue=item.get("memory_cue","")
            if not cue.strip() or "?" in cue or "\ufffd" in cue or len(cue)<10:
                raise ValueError(f"{batch.name}/{word}: invalid canonical manifest cue {cue!r}")
            if scene.get("memory_cue")!=cue:
                scene["memory_cue"]=cue
                design_changed=True
                changes["design_cues_synced"]+=1
        if design_changed:
            updates.append((dp,design));pending[dp]=design
        if manifest_changed:
            updates.append((mp,manifest));pending[mp]=manifest
        if words_changed:
            updates.append((wp,words));pending[wp]=words
        if design_changed or manifest_changed or words_changed:
            changes["batches_changed"]+=1

    if seen!=set(corrections) or changes["semantic_records_repaired"]!=len(corrections):
        raise ValueError(f"semantic correction coverage mismatch: {seen}")

    checked=0
    for batch in sorted(p for p in BATCHES.glob("b*") if p.is_dir()):
        dp=batch/"scene-design.json";mp=batch/"scene-manifest.json"
        design=pending.get(dp) or json.loads(dp.read_text(encoding="utf-8"))
        manifest=pending.get(mp) or json.loads(mp.read_text(encoding="utf-8"))
        cues={x["headword"].casefold():x["memory_cue"] for x in manifest["items"]}
        if set(design["scenes"])!=set(cues):raise ValueError(f"{batch.name}: final cue coverage mismatch")
        for word,scene in design["scenes"].items():
            cue=scene.get("memory_cue","")
            if not cue.strip() or "?" in cue or "\ufffd" in cue or len(cue)<10:
                raise ValueError(f"{batch.name}/{word}: invalid final design cue")
            if cue!=cues[word]:raise ValueError(f"{batch.name}/{word}: design/manifest cue mismatch")
            checked+=1
    if checked!=len(lex):raise ValueError(f"expected {len(lex)} cues, checked {checked}")

    report={
      "status":"applied" if apply else "dry_run_pass",
      "words":checked,"design_cues_synced":changes["design_cues_synced"],
      "semantic_records_repaired":changes["semantic_records_repaired"],
      "batches_changed":changes["batches_changed"],
      "canonical_source":"scene-manifest.json memory_cue (the same cue consumed by build_visual_expansion_index.py)",
      "semantic_source":"Original Redbook APKG Definition senses and inline examples; APKG SHA-256 verified in semantic-rescue-v1/prepare_pack.py",
      "invalid_cues_remaining":0,"design_manifest_mismatches_remaining":0,
      "backup_dir":str(BACKUP) if apply else None,
    }
    if apply:
        backup(LEXICON)
        for path,value in updates:
            backup(path)
            atomic_json(path,value)
        atomic_json(LEXICON,lex)
        (PACK.parent/"cue-reconciliation-report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    return report

if __name__=="__main__":
    ap=argparse.ArgumentParser()
    ap.add_argument("--apply",action="store_true")
    args=ap.parse_args()
    print(json.dumps(main(args.apply),ensure_ascii=False,indent=2))
