import { Check, ChevronLeft, ChevronRight, Download, Upload, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { exportPayload, loadVerdicts, saveVerdicts, type QaRejectReason, type QaVerdicts } from "../lib/qaVerdicts";
import { go } from "../lib/router";
import { nextQaCursor } from "../lib/qaCursor";
import { useKeys } from "./Learn";

interface QaItem {
  id: string;
  headword: string;
  pos?: string;
  target_sense?: string;
  memory_cue?: string;
  group?: string;
  background?: string;
  assets?: string[];
  image: string | null;
  /** qa_triage.py 预审标记（如“A: 线索与义项无共享汉字…”）。 */
  triage?: string[];
}

interface QaBatch {
  batch: string;
  semantic_review_status?: string;
  items: QaItem[];
}

type Filter = "todo" | "priority" | "collide" | "all";

const REJECT_LABEL: [QaRejectReason, string][] = [
  ["mismatch", "与义项不符"],
  ["confusable", "与其他词易混"],
  ["unclear", "看不懂"],
];

/** 扩充批次图片 QA 审核台：逐张过目，判定结果同步到 .local 供管线消费。 */
export function QaReview() {
  const [batches, setBatches] = useState<QaBatch[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [verdicts, setVerdicts] = useState<QaVerdicts>({});
  const [filter, setFilter] = useState<Filter>("todo");
  const [cursor, setCursor] = useState(0);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [severitySort, setSeveritySort] = useState(false);

  useEffect(() => {
    setVerdicts(loadVerdicts());
    fetch("/local/qa-expansion/index.json", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`加载失败（${r.status}）`))))
      .then((data: { batches: QaBatch[] }) => setBatches(data.batches ?? []))
      .catch((e: Error) => setLoadError(e.message));
  }, []);

  const items = useMemo(() => batches.flatMap((b) => b.items.map((it) => ({ ...it, batch: b.batch }))), [batches]);
  const sceneUse = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const it of items) {
      const key = `${it.background}|${[...(it.assets ?? [])].sort().join(",")}`;
      m.set(key, [...(m.get(key) ?? []), it.headword]);
    }
    return m;
  }, [items]);

  const visible = useMemo(() => {
    let list: typeof items;
    if (filter === "priority") list = items.filter((it) => it.group === "abstract" || it.group === "confusable_or_polysemy");
    else if (filter === "collide") list = items.filter((it) => (sceneUse.get(`${it.background}|${[...(it.assets ?? [])].sort().join(",")}`) ?? []).some((w) => w !== it.headword));
    else if (filter === "todo") list = items.filter((it) => !verdicts[it.id]);
    else list = items;
    if (severitySort) {
      const rank = (it: (typeof items)[number]) => {
        const ts = it.triage ?? [];
        if (ts.some((t) => t.startsWith("A:"))) return 0;
        if (ts.some((t) => t.startsWith("D:"))) return 1;
        return ts.length ? 2 : 3;
      };
      list = [...list].sort((a, b) => rank(a) - rank(b));
    }
    return list;
  }, [items, filter, verdicts, sceneUse, severitySort]);

  const current = visible[Math.min(cursor, visible.length - 1)];
  const judged = Object.keys(verdicts).length;
  const passed = Object.values(verdicts).filter((e) => e.v === "pass").length;

  const record = useCallback(
    (v: "pass" | "reject", r?: QaRejectReason) => {
      if (!current) return;
      setVerdicts((prev) => {
        const next = { ...prev, [current.id]: { v, ...(r ? { r } : {}), t: Date.now() } };
        saveVerdicts(next);
        return next;
      });
      // In the "todo" view, recording removes this card from the visible list.
      // Keep the same index so the next unreviewed card slides into its place.
      setCursor((c) => nextQaCursor(c, visible.length, filter === "todo"));
    },
    [current, filter, visible.length],
  );

  const sync = useCallback(async () => {
    try {
      const res = await fetch("/local/qa-expansion/verdicts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(exportPayload(verdicts, "app")),
      });
      if (!res.ok) throw new Error(String(res.status));
      setSyncedAt(new Date().toLocaleTimeString());
    } catch {
      setSyncedAt("同步失败");
    }
  }, [verdicts]);

  const download = useCallback(() => {
    const blob = new Blob([JSON.stringify(exportPayload(verdicts, "app"), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "qa-app-verdicts.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }, [verdicts]);

  useKeys({
    "1": () => record("pass"),
    "2": () => record("reject", "mismatch"),
    "3": () => record("reject", "confusable"),
    "4": () => record("reject", "unclear"),
    ArrowRight: () => setCursor((c) => Math.min(c + 1, visible.length - 1)),
    ArrowLeft: () => setCursor((c) => Math.max(0, c - 1)),
  });

  const sceneMates = current
    ? (sceneUse.get(`${current.background}|${[...(current.assets ?? [])].sort().join(",")}`) ?? []).filter((w) => w !== current.headword)
    : [];

  return (
    <div className="qa-page">
      <header className="qa-top">
        <button className="icon-btn" onClick={() => go({ page: "me" })} aria-label="返回我的">
          <X size={20} />
        </button>
        <h1 className="qa-title">图片 QA 审核</h1>
        <span className="qa-progress">
          已审 {judged} / {items.length} · 合格 {passed}
        </span>
      </header>

      <div className="qa-toolbar">
        {(
          [
            ["todo", "未审"],
            ["priority", "优先组（抽象/易混）"],
            ["collide", "碰撞簇"],
            ["all", "全部"],
          ] as [Filter, string][]
        ).map(([value, label]) => (
          <button key={value} className={`qa-filter ${filter === value ? "is-on" : ""}`} onClick={() => { setFilter(value); setCursor(0); }}>
            {label}
          </button>
        ))}
        <select className="qa-batch-select" value={current?.batch ?? ""} onChange={(e) => { setFilter("all"); const idx = items.findIndex((it) => it.batch === e.target.value); setCursor(Math.max(0, idx)); }} aria-label="跳转到批次">
          {[...new Set(items.map((it) => it.batch))].map((b) => {
            const batchItems = items.filter((it) => it.batch === b);
            const done = batchItems.filter((it) => verdicts[it.id]).length;
            return (
              <option key={b} value={b}>
                {b}（{done}/{batchItems.length}）
              </option>
            );
          })}
        </select>
        <button className={`qa-filter ${severitySort ? "is-on" : ""}`} onClick={() => setSeveritySort((s) => !s)} title="A 类语义脱钩优先，其次 D 类构图碰撞">
          按预审排序
        </button>
        <span className="qa-toolbar-gap" />
        <button className="btn btn-ghost" onClick={sync}>
          <Upload size={16} /> 同步到管线
        </button>
        <button className="btn btn-ghost" onClick={download}>
          <Download size={16} /> 导出 JSON
        </button>
      </div>
      {syncedAt && <p className="qa-sync-note">管线同步：{syncedAt}（.local/visual-expansion/qa-triage/app-verdicts.json）</p>}

      {loadError && <p className="qa-empty">加载失败：{loadError}（需要开发或预览服务器）</p>}
      {!loadError && !items.length && <p className="qa-empty">没有加载到扩充批次。先运行视觉扩充管线生成批次。</p>}
      {!loadError && items.length > 0 && !current && <p className="qa-empty">当前筛选下没有待审图片 🎉 换个筛选或稍后再来。</p>}

      {current && (
        <main className="qa-card" key={current.id}>
          <p className="qa-meta">
            {current.batch} · {current.group} · {current.pos} {current.headword}
          </p>
          <figure className="qa-art">
            {current.image ? <img src={current.image} alt={`${current.headword} 场景图`} /> : <div className="plate" />}
          </figure>
          <section className="qa-info">
            <h2 lang="en">{current.headword}</h2>
            <p className="qa-sense">{current.target_sense}</p>
            <p className="qa-cue">记忆线索：{current.memory_cue}</p>
            {(current.triage?.length ?? 0) > 0 && (
              <p className="qa-triage-badges">
                {current.triage!.map((t, i) => (
                  <span key={i} className={`qa-badge ${t.startsWith("A:") ? "is-high" : t.startsWith("D:") ? "is-mid" : "is-low"}`}>
                    {t}
                  </span>
                ))}
              </p>
            )}
            {sceneMates.length > 0 && (
              <p className="qa-warn">⚠ 构图碰撞：与 {sceneMates.slice(0, 4).join("、")} 场景组合相同</p>
            )}
          </section>
          <div className="qa-actions">
            <button className="btn btn-sage btn-xl" onClick={() => record("pass")}>
              <Check size={20} /> 合格 <kbd>1</kbd>
            </button>
            <div className="qa-reject-group">
              {REJECT_LABEL.map(([reason, label], i) => (
                <button key={reason} className="btn btn-terra" onClick={() => record("reject", reason)}>
                  <X size={16} /> {label} <kbd>{i + 2}</kbd>
                </button>
              ))}
            </div>
          </div>
          <div className="qa-nav">
            <button className="icon-btn" onClick={() => setCursor((c) => Math.max(0, c - 1))} disabled={cursor === 0} aria-label="上一张">
              <ChevronLeft size={20} />
            </button>
            <span>
              {Math.min(cursor + 1, visible.length)} / {visible.length}
            </span>
            <button className="icon-btn" onClick={() => setCursor((c) => Math.min(c + 1, visible.length - 1))} disabled={cursor >= visible.length - 1} aria-label="下一张">
              <ChevronRight size={20} />
            </button>
          </div>
        </main>
      )}
    </div>
  );
}
