from __future__ import annotations
import json, pathlib, collections
ROOT = pathlib.Path(__file__).resolve().parents[1]
VROOT = ROOT / ".local" / "visual-expansion"
INDEX = json.loads((VROOT / "index.json").read_text(encoding="utf-8"))
TRIAGE = json.loads((VROOT / "qa-triage" / "triage.json").read_text(encoding="utf-8"))
words = INDEX["words"]
flags = {x["headword"].casefold(): x for x in TRIAGE.get("flags", [])}
priority = {x["headword"].casefold(): x for x in TRIAGE.get("priority_review", [])}
manifest_by_word = {}
for batch_dir in sorted((VROOT / "batches").glob("b*")):
    p = batch_dir / "scene-manifest.json"
    if not p.exists():
        continue
    manifest = json.loads(p.read_text(encoding="utf-8"))
    for item in manifest.get("items", []):
        manifest_by_word[item["headword"].casefold()] = item

def bigrams(s: str) -> set[str]:
    chars = [c for c in str(s or "") if "\u3400" <= c <= "\u9fff"]
    return {chars[i] + chars[i+1] for i in range(len(chars)-1)}

def cue_score(item: dict) -> float:
    sense = bigrams(item.get("target_sense", ""))
    cue = bigrams(item.get("memory_cue", ""))
    if not sense:
        return 0.0
    return len(sense & cue) / len(sense)

def puzzle_motif_lexically_compatible(item: dict) -> bool:
    word = item.get("headword", "").casefold()
    sense = item.get("target_sense", "")
    cue = item.get("memory_cue", "")
    explicit = {
        "puzzle", "solve", "solution", "problem", "logic", "logical",
        "complex", "complicated", "component", "comprise", "consist",
        "constituent", "element", "elementary", "coherent", "coherence",
        "system", "structure", "combine", "combination", "resolve",
        "deduce", "infer", "grasp", "understand", "understanding"
    }
    semantic_terms = ("谜", "拼图", "难题", "解决", "答案", "逻辑", "复杂",
                      "组成", "构成", "成分", "系统", "连贯", "完整", "结构",
                      "推断", "推理", "理解", "组合", "部件", "组件")
    return word in explicit or any(t in sense or t in cue for t in semantic_terms)

scene_groups = collections.defaultdict(list)
hash_groups = collections.defaultdict(list)
asset_groups = collections.defaultdict(list)
for w in words:
    item = manifest_by_word.get(w["headword"].casefold())
    if not item:
        continue
    signature = (item.get("background", ""), tuple(sorted(item.get("assets", []))))
    scene_groups[signature].append(w["headword"].casefold())
    asset_groups[tuple(sorted(item.get("assets", [])))].append(w["headword"].casefold())
    if item.get("sha256"):
        hash_groups[item["sha256"]].append(w["headword"].casefold())

scene_keeper = {}
for sig, members in scene_groups.items():
    if len(members) < 2:
        continue
    # Keep the earliest book-order item only as a deduplication placeholder, not as a semantic approval.
    scene_keeper[sig] = min(members, key=lambda k: manifest_by_word[k].get("book_order", 10**9))

hash_keeper = {}
for sha, members in hash_groups.items():
    if len(members) < 2:
        continue
    # Keep the earliest book-order item only as a deduplication placeholder, not as a semantic approval.
    hash_keeper[sha] = min(members, key=lambda k: manifest_by_word[k].get("book_order", 10**9))

records = []
for w in words:
    key = w["headword"].casefold()
    item = manifest_by_word.get(key, {})
    f = flags.get(key)
    checks = f.get("checks", []) if f else []
    codes = sorted({c.split(":", 1)[0] for c in checks})
    assets = item.get("assets", [])
    has_puzzle = "prop:puzzle" in assets
    sig = (item.get("background", ""), tuple(sorted(assets)))
    sha = item.get("sha256")
    reasons = []
    observations = []
    status = "unflagged"
    if "A" in codes:
        reasons.append("semantic_anchor_disconnected_from_target_sense")
    if len(scene_groups.get(sig, [])) > 1 and scene_keeper.get(sig) != key:
        reasons.append("exact_scene_collision_nonrepresentative")
        observations.append("same_background_and_asset_combination_as:" + ",".join(scene_groups[sig]))
    if sha and len(hash_groups.get(sha, [])) > 1 and hash_keeper.get(sha) != key:
        reasons.append("byte_identical_image_duplicate")
        observations.append("same_sha256_as:" + ",".join(hash_groups[sha]))
    if has_puzzle and not puzzle_motif_lexically_compatible(item):
        reasons.append("puzzle_motif_not_lexically_supported_by_target_sense_or_cue")
        observations.append("puzzle_prop_used_without_lexical_support; human_check_required")
    if "D" in codes and len(scene_groups.get(sig, [])) <= 1:
        reasons.append("triage_detected_semantic_scene_collision")
    if reasons:
        status = "replacement_candidate"
    else:
        if "B" in codes:
            reasons.append("weak_chinese_semantic_anchor_overlap")
        if key in priority:
            reasons.append("abstract_or_confusable_word_priority_review")
        if has_puzzle:
            reasons.append("puzzle_motif_requires_human_acceptance")
        if len(asset_groups.get(tuple(sorted(assets)), [])) > 1:
            reasons.append("reused_asset_combination_across_different_backgrounds")
        if reasons:
            status = "review_candidate"
    records.append({
        "id": w.get("id"), "book_order": w.get("book_order"),
        "headword": w.get("headword"), "pos": w.get("pos"),
        "target_sense": w.get("target_sense") or w.get("senses_zh", [""])[0],
        "image": w.get("image") or (item.get("image") if item else None),
        "batch": w.get("batch"), "status": status, "reasons": reasons,
        "visual_observations": observations, "assets": assets,
        "background": item.get("background"), "sha256": sha,
        "collision_cluster": scene_groups[sig] if len(scene_groups.get(sig, [])) > 1 else [],
        "triage_checks": checks, "priority_review": key in priority,
        "puzzle_motif": has_puzzle,
        "puzzle_motif_lexically_compatible": puzzle_motif_lexically_compatible(item) if has_puzzle else None,
        "cue_overlap_proxy": round(cue_score(item), 4) if item else None,
        "audit_basis": "manifest_and_triage_metadata_only_contact_sheets_not_visually_verified_in_this_run"
    })

counts = collections.Counter(r["status"] for r in records)
replace_queue = [r for r in records if r["status"] == "replacement_candidate"]
review_queue = [r for r in records if r["status"] == "review_candidate"]
summary = {
    "generated_at": "2026-11-04", "project": "Visual Vocab",
    "coverage": {"words": len(records), "batches": len(INDEX.get("batches", [])), "contact_sheets_available": 66, "contact_sheets_visually_verified": 0},
    "method": {
        "visual": "66 contact sheets are indexed/available, but this audit run did not verify their visual contents. No corpus-wide human visual inspection is claimed.",
        "metadata": "Per-word target-sense fields, scene assets, exact scene collisions, duplicate SHA-256 values, and existing triage flags were cross-checked. This does not establish image meaning.",
        "statuses": {"unflagged": "No metadata rule triggered; this is not a visual or semantic approval.", "review_candidate": "Metadata heuristics suggest ambiguity; human review required.", "replacement_candidate": "Collision or heuristic warning suggests replacement may be needed; verify the image before replacing."}
    },
    "counts": dict(counts),
    "automated_triage": {
        "flagged_words": len(flags), "priority_review_words": len(priority),
        "A_semantic_disconnect": sum(1 for x in TRIAGE.get("flags", []) if any(c.startswith("A:") for c in x.get("checks", []))),
        "B_weak_anchor": sum(1 for x in TRIAGE.get("flags", []) if any(c.startswith("B:") for c in x.get("checks", []))),
        "D_scene_collision": sum(1 for x in TRIAGE.get("flags", []) if any(c.startswith("D:") for c in x.get("checks", [])))
    },
    "collision_analysis": {
        "exact_background_asset_clusters": sum(1 for v in scene_groups.values() if len(v) > 1),
        "words_in_exact_background_asset_clusters": sum(len(v) for v in scene_groups.values() if len(v) > 1),
        "excess_words_requiring_distinct_scene": sum(len(v)-1 for v in scene_groups.values() if len(v) > 1),
        "identical_sha256_clusters": sum(1 for v in hash_groups.values() if len(v) > 1),
        "identical_sha256_words": sum(len(v) for v in hash_groups.values() if len(v) > 1),
        "same_asset_set_different_background_words": sum(len(v) for v in asset_groups.values() if len(v) > 1)
    },
    "puzzle_motif": {
        "words_using_prop_puzzle": sum(1 for r in records if r["puzzle_motif"]),
        "words_flagged_as_replacement_candidates_by_puzzle_string_heuristic": sum(1 for r in records if "puzzle_motif_not_lexically_supported_by_target_sense_or_cue" in r["reasons"]),
        "words_flagged_for_human_review_due_to_puzzle_motif": sum(1 for r in records if r["puzzle_motif"] and r["status"] == "review_candidate")
    },
    "original_assets_modified": False
}
outdir = ROOT / ".local" / "image-audit" / "full-audit-20261104"
outdir.mkdir(parents=True, exist_ok=True)
(outdir / "image_audit_full.json").write_text(json.dumps({"summary": summary, "items": records}, ensure_ascii=False, indent=2), encoding="utf-8")
(outdir / "image_replace_queue.json").write_text(json.dumps({"summary": summary, "items": replace_queue}, ensure_ascii=False, indent=2), encoding="utf-8")
(outdir / "image_review_queue.json").write_text(json.dumps({"summary": summary, "items": review_queue}, ensure_ascii=False, indent=2), encoding="utf-8")
lines = [
"# Visual Vocab 6,529-image full-corpus audit", "",
"- Date: 2026-11-04", "- Coverage: 6,529 words / 66 batches / 66 contact sheets",
"- Visual review level: contact sheets are indexed for all 66 batches, but corpus-wide visual inspection was not completed in this run.",
"- Original SVG assets: unchanged.", "", "## Decision counts", "",
"| Status | Count | Meaning |", "|---|---:|---|",
f"| unflagged | {counts.get('unflagged',0)} | No metadata rule triggered; not a QA pass |",
f"| review_candidate | {counts.get('review_candidate',0)} | Human semantic review required |",
f"| replacement_candidate | {counts.get('replacement_candidate',0)} | Verify visually before replacing |", "",
"## Key findings", "",
f"- Automated pre-triage flagged {len(flags)} words; {len(priority)} are in the abstract/confusable priority set.",
f"- Exact same-background + same-asset scene clusters: {summary['collision_analysis']['exact_background_asset_clusters']} clusters covering {summary['collision_analysis']['words_in_exact_background_asset_clusters']} words; {summary['collision_analysis']['excess_words_requiring_distinct_scene']} excess instances require a distinct scene.",
f"- Identical SHA-256 image clusters: {summary['collision_analysis']['identical_sha256_clusters']} clusters covering {summary['collision_analysis']['identical_sha256_words']} words.",
f"- {summary['puzzle_motif']['words_using_prop_puzzle']} words use the puzzle prop; the lexically unsupported count is a string heuristic only and is a candidate queue, not a human rejection.", "",
"## Files", "",
"- image_audit_full.json: all 6,529 per-word decisions and evidence.",
"- image_replace_queue.json: replacement candidates requiring visual confirmation.",
"- image_review_queue.json: review candidates requiring human semantic judgment.", "",
"## Replacement gate", "",
"Do not overwrite original SVGs directly. Generate replacements into a versioned directory, validate each image against the exact target sense, and update the active index only through an explicit reversible mapping. Keep original SVGs as rollback assets.", "",
"## Important qualification", "",
"This is a metadata/heuristic audit, not a visual pass. `unflagged` does not mean approved. Puzzle-motif compatibility and cue overlap are string-based proxies that can produce false positives and false negatives. A human must inspect the exact image against the target sense before any replacement or release decision."
]
(outdir / "image_audit_report.md").write_text("\n".join(lines)+"\n", encoding="utf-8")
print(json.dumps(summary, ensure_ascii=False, indent=2))
