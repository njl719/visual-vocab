"""把 #/qa 审核台的判定结果落回各批次（只增不覆盖）。

读取 .local/visual-expansion/qa-triage/app-verdicts.json（由应用审核台的
「同步到管线」按钮写入），按批次写出 qa-verdicts.json，并在每批
QA_REPORT.json 里追加 human_qa_* 统计字段。不改动 manifest 的既有字段。

运行：python -I scripts/qa_apply.py
"""
from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / ".local/visual-expansion"
VERDICTS_FILE = BASE / "qa-triage/app-verdicts.json"


def main() -> int:
    if not VERDICTS_FILE.exists():
        print("no app-verdicts.json — 先在应用 #/qa 审核台点「同步到管线」")
        return 1
    payload = json.loads(VERDICTS_FILE.read_text(encoding="utf-8"))
    verdicts: dict[str, dict] = payload.get("verdicts", {})
    if not verdicts:
        print("verdicts 为空，无事可做")
        return 0

    by_batch: dict[str, dict[str, dict]] = {}
    unknown: list[str] = []
    for bdir in sorted((BASE / "batches").iterdir()):
        manifest = bdir / "scene-manifest.json"
        if not manifest.exists():
            continue
        data = json.loads(manifest.read_text(encoding="utf-8"))
        ids = {it["id"] for it in data.get("items", [])}
        mine = {vid: entry for vid, entry in verdicts.items() if vid in ids}
        if mine:
            by_batch[bdir.name] = mine

    for vid in verdicts:
        if not any(vid in mine for mine in by_batch.values()):
            unknown.append(vid)

    now = datetime.now().isoformat(timespec="seconds")
    for bname, mine in by_batch.items():
        bdir = BASE / "batches" / bname
        (bdir / "qa-verdicts.json").write_text(
            json.dumps({"batch": bname, "generated": now, "source": "app#/qa", "items": mine}, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        report_path = bdir / "QA_REPORT.json"
        if report_path.exists():
            report = json.loads(report_path.read_text(encoding="utf-8"))
            passed = sum(1 for e in mine.values() if e.get("v") == "pass")
            report["human_qa"] = {
                "generated": now,
                "total": len(mine),
                "pass": passed,
                "reject": len(mine) - passed,
            }
            report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

    print(json.dumps({
        "batches_updated": len(by_batch),
        "verdicts_applied": sum(len(m) for m in by_batch.values()),
        "unknown_ids": len(unknown),
        "generated": now,
    }, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
