import { ArrowRight, BookPlus, Check, FileText, ListPlus, Pencil, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAtlas } from "../atlas/context";
import { unlockAudio } from "../lib/audio";
import { go, openWord } from "../lib/router";
import { normalize } from "../lib/text";
import { mergeCustomWordsIntoAtlas, parseCustomWordsInput, type CustomWord } from "../store/customWords";
import { buildSession } from "../store/session";
import { isMastered } from "../store/srs";
import {
  addBookmarksBatch,
  addCustomWordsBatch,
  removeCustomWord,
  store,
  upsertCustomWord,
  useStore,
} from "../store/store";
import { Sheet } from "./Sheet";
import { toast } from "./Toast";

type Tab = "single" | "batch" | "manage";

export function CustomWordModal({
  open,
  onClose,
  initialTab = "batch",
}: {
  open: boolean;
  onClose: () => void;
  initialTab?: Tab;
}) {
  const atlas = useAtlas();
  const customWords = useStore((s) => s.progress.customWords ?? []);
  const cards = useStore((s) => s.progress.cards);
  const [tab, setTab] = useState<Tab>(initialTab);

  // Single-word form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [word, setWord] = useState("");
  const [pos, setPos] = useState("");
  const [zh, setZh] = useState("");
  const [source, setSource] = useState("");
  const [exampleEn, setExampleEn] = useState("");
  const [exampleZh, setExampleZh] = useState("");
  const [note, setNote] = useState("");

  // Batch import state
  const [rawBatch, setRawBatch] = useState("");
  const [batchSource, setBatchSource] = useState("");

  const resetSingleForm = useCallback(() => {
    setEditingId(null);
    setWord("");
    setPos("");
    setZh("");
    setSource("");
    setExampleEn("");
    setExampleZh("");
    setNote("");
  }, []);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    } else {
      resetSingleForm();
    }
  }, [open, initialTab, resetSingleForm]);

  const startEditing = (cw: CustomWord) => {
    setEditingId(cw.id);
    setWord(cw.word);
    setPos(cw.pos);
    setZh(cw.zh);
    setSource(cw.source ?? "");
    setExampleEn(cw.exampleEn ?? "");
    setExampleZh(cw.exampleZh ?? "");
    setNote(cw.note ?? "");
    setTab("single");
  };

  const cancelEditing = () => {
    resetSingleForm();
    setTab("manage");
  };

  const parsedBatch = useMemo(
    () => parseCustomWordsInput(rawBatch, atlas, batchSource),
    [rawBatch, atlas, batchSource],
  );

  const hasImportableBatch =
    parsedBatch.matchedCatalog.length > 0 ||
    parsedBatch.newWords.length > 0 ||
    parsedBatch.existingCustom.length > 0;

  const launchFsrsForIds = (ids: string[], label: string, newlyAddedCustom?: readonly CustomWord[]) => {
    const valid = [...new Set(ids)].filter(Boolean);
    if (!valid.length) return;
    unlockAudio();
    const { progress, settings } = store.get();
    const activeAtlas = newlyAddedCustom?.length ? mergeCustomWordsIntoAtlas(atlas, newlyAddedCustom) : atlas;
    const nextSession = buildSession(activeAtlas, progress, settings, {
      ids: valid,
      mode: "drill-custom",
      label,
    });
    if (!nextSession.steps.length) {
      toast("暂无可复习的生词条。", "warn");
      return;
    }
    store.progress((p) => ({ ...p, session: nextSession }));
    onClose();
    go({ page: "learn" });
  };

  const handleSaveSingle = (startNow: boolean) => {
    const trimmedWord = word.trim();
    const trimmedZh = zh.trim();
    if (!trimmedWord || !/[A-Za-z]/.test(trimmedWord)) {
      toast("请填写有效的英文单词或短语。", "warn");
      return;
    }
    if (!trimmedZh) {
      toast("请填写中文释义。", "warn");
      return;
    }
    const normNew = normalize(trimmedWord);
    const colliding = customWords.find(
      (w) =>
        w.id !== editingId &&
        (w.word.toLowerCase() === trimmedWord.toLowerCase() || (normNew && normalize(w.word) === normNew)),
    );
    if (editingId && colliding) {
      toast(`生词本中已存在「${colliding.word}」，请避免重复词条。`, "warn");
      return;
    }
    const updatedExisting = Boolean(editingId || colliding);
    const saved = upsertCustomWord(
      {
        word: trimmedWord,
        pos: pos.trim(),
        zh: trimmedZh,
        source: source.trim(),
        exampleEn: exampleEn.trim(),
        exampleZh: exampleZh.trim(),
        note: note.trim(),
      },
      editingId ?? undefined,
    );
    if (!saved) {
      toast("词条保存失败，请检查拼写和释义。", "warn");
      return;
    }
    const wasEditing = Boolean(editingId);
    resetSingleForm();
    toast(updatedExisting ? `已更新自定义生词：${saved.word}` : `已加入自由生词本：${saved.word}`, "ok");
    if (wasEditing) {
      setTab("manage");
      return;
    }
    if (startNow) {
      launchFsrsForIds([saved.id], "自由生词本 · FSRS 复习", [saved]);
    }
  };

  const handleImportBatch = (startNow: boolean) => {
    const { matchedCatalog, existingCustom, newWords } = parsedBatch;
    if (!matchedCatalog.length && !newWords.length && !existingCustom.length) {
      toast("没有检测到可导入的词条，请按「单词 - 中文释义」格式粘贴。", "warn");
      return;
    }
    // Bookmark all matched catalog words in a single batch mutation so they enter Saved/Bookmarks cleanly.
    addBookmarksBatch(matchedCatalog.map((m) => m.catalogId));
    // Capture any words already stored in progress.customWords (whether recognized by parser or matched by store).
    const existingByNorm = new Map<string, string>();
    for (const cw of store.get().progress.customWords ?? []) {
      existingByNorm.set(cw.word.toLowerCase(), cw.id);
      const n = normalize(cw.word);
      if (n) existingByNorm.set(n, cw.id);
    }
    const alreadyInWordbookIds = new Set<string>(existingCustom.map((item) => item.customId));
    const trulyNewDrafts = newWords.filter((d) => {
      const hitId = existingByNorm.get(d.word.toLowerCase()) ?? existingByNorm.get(normalize(d.word));
      if (hitId) {
        alreadyInWordbookIds.add(hitId);
        return false;
      }
      return true;
    });
    const addedCustom = addCustomWordsBatch(trulyNewDrafts);
    const alreadyCount = alreadyInWordbookIds.size;
    const parts: string[] = [];
    if (matchedCatalog.length > 0) parts.push(`命中词库 ${matchedCatalog.length} 个`);
    if (addedCustom.length > 0) parts.push(`新建自定义词 ${addedCustom.length} 个`);
    if (alreadyCount > 0) parts.push(`已在生词本 ${alreadyCount} 个`);
    const total = matchedCatalog.length + addedCustom.length + alreadyCount;
    setRawBatch("");
    toast(`已就绪 ${total} 个词（${parts.join(" · ")}）`, "ok");
    if (startNow) {
      const reviewTargetIds = [
        ...matchedCatalog.map((m) => m.catalogId),
        ...addedCustom.map((w) => w.id),
        ...alreadyInWordbookIds,
      ];
      if (reviewTargetIds.length > 0) {
        launchFsrsForIds(reviewTargetIds, "真题生词 · FSRS 复习", addedCustom);
      } else {
        setTab("manage");
      }
    }
  };

  return (
    <Sheet open={open} onClose={onClose} label="自由生词本 · 导入真题阅读生词" wide>
      <div className="cw-modal">
        <header className="cw-head">
          <p className="eyebrow">自由生词本 · FSRS 直通</p>
          <h2 className="cw-title">把真题阅读生词，直接接入 FSRS 复习</h2>
          <p className="muted">
            已收录在 6,529 词库中的词会自动关联配图、发音与真题例句；超纲词或真题短语会自动建卡并进入 FSRS 间隔复习与跨端同步。
          </p>
        </header>

        <div className="segmented cw-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "batch"} className={tab === "batch" ? "is-on" : ""} onClick={() => setTab("batch")}>
            <ListPlus size={15} /> 批量粘贴导入
          </button>
          <button type="button" role="tab" aria-selected={tab === "single"} className={tab === "single" ? "is-on" : ""} onClick={() => setTab("single")}>
            <BookPlus size={15} /> {editingId ? "编辑生词" : "单个录入"}
          </button>
          <button type="button" role="tab" aria-selected={tab === "manage"} className={tab === "manage" ? "is-on" : ""} onClick={() => setTab("manage")}>
            <FileText size={15} /> 我的生词 ({customWords.length})
          </button>
        </div>

        {tab === "batch" && (
          <div className="cw-panel">
            <label className="cw-field">
              <span>统一来源标签（可选，如 2024 英语一 Text 2）</span>
              <input
                type="text"
                value={batchSource}
                onChange={(e) => setBatchSource(e.target.value)}
                placeholder="例如：2024 英语一 Text 2"
              />
            </label>
            <label className="cw-field">
              <span>粘贴生词列表（每行一个，支持「词 - 释义」、Tab 分隔或纯英文词自动匹配词库）</span>
              <textarea
                rows={7}
                value={rawBatch}
                onChange={(e) => setRawBatch(e.target.value)}
                placeholder={[
                  "ubiquitous - adj. 无处不在的 [2023 英语一 Text 3]",
                  "status quo：现状",
                  "address",
                  "beg the question - 偷换论题，循环论证",
                ].join("\n")}
                spellCheck={false}
              />
            </label>
            {(hasImportableBatch || parsedBatch.skipped.length > 0) && (
              <div className="cw-preview">
                <div className="cw-preview-stats">
                  <span className="cw-badge is-sage">
                    <Check size={13} /> 命中主词库 {parsedBatch.matchedCatalog.length} 词
                  </span>
                  <span className="cw-badge is-sky">新建自定义词 {parsedBatch.newWords.length} 词</span>
                  {parsedBatch.existingCustom.length > 0 && (
                    <span className="cw-badge is-ochre">已在生词本 {parsedBatch.existingCustom.length} 词</span>
                  )}
                  {parsedBatch.skipped.length > 0 && (
                    <span className="cw-badge is-warn">待完善/跳过 {parsedBatch.skipped.length} 行</span>
                  )}
                </div>
                {parsedBatch.skipped.length > 0 && (
                  <ul className="cw-skip-list">
                    {parsedBatch.skipped.slice(0, 4).map((s, idx) => (
                      <li key={idx}>
                        <code>{s.line}</code> · {s.reason}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <div className="cw-actions">
              <button
                type="button"
                className="btn btn-ghost"
                disabled={!hasImportableBatch}
                onClick={() => handleImportBatch(false)}
              >
                仅导入生词本
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!hasImportableBatch}
                onClick={() => handleImportBatch(true)}
              >
                导入并准备 FSRS 复习 <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {tab === "single" && (
          <div className="cw-panel">
            {editingId && (
              <div className="cw-edit-banner" role="status">
                <span>正在编辑生词本词条，保存后将保留原有 FSRS 记忆进度。</span>
                <button type="button" className="link" onClick={cancelEditing}>
                  取消编辑
                </button>
              </div>
            )}
            <div className="cw-row-2">
              <label className="cw-field">
                <span>英文单词 / 短语 *</span>
                <input
                  type="text"
                  value={word}
                  onChange={(e) => setWord(e.target.value)}
                  placeholder="例如：ubiquitous / status quo"
                  spellCheck={false}
                />
              </label>
              <label className="cw-field">
                <span>词性（可选）</span>
                <input type="text" value={pos} onChange={(e) => setPos(e.target.value)} placeholder="adj. / v. / n." />
              </label>
            </div>
            <div className="cw-row-2">
              <label className="cw-field">
                <span>中文释义（考研语境义）*</span>
                <input
                  type="text"
                  value={zh}
                  onChange={(e) => setZh(e.target.value)}
                  placeholder="例如：无处不在的；普遍存在的"
                />
              </label>
              <label className="cw-field">
                <span>真题出处（可选）</span>
                <input
                  type="text"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  placeholder="例如：2023 英语一 Text 2"
                />
              </label>
            </div>
            <label className="cw-field">
              <span>真题原句（可选）</span>
              <input
                type="text"
                value={exampleEn}
                onChange={(e) => setExampleEn(e.target.value)}
                placeholder="Smartphones have become ubiquitous in modern classrooms."
              />
            </label>
            <label className="cw-field">
              <span>例句翻译 / 个人助记（可选）</span>
              <input
                type="text"
                value={exampleZh}
                onChange={(e) => setExampleZh(e.target.value)}
                placeholder="智能手机在现代课堂中已变得无处不在。"
              />
            </label>
            <label className="cw-field">
              <span>考点备注（可选）</span>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="如：熟词僻义注意此处作动词……"
              />
            </label>
            <div className="cw-actions">
              {editingId ? (
                <>
                  <button type="button" className="btn btn-ghost" onClick={cancelEditing}>
                    取消编辑
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => handleSaveSingle(false)}>
                    <Check size={16} /> 保存修改
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="btn btn-ghost" onClick={() => handleSaveSingle(false)}>
                    保存词条
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => handleSaveSingle(true)}>
                    保存并加入复习 <ArrowRight size={16} />
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {tab === "manage" && (
          <div className="cw-panel">
            {customWords.length === 0 ? (
              <p className="muted cw-empty">
                还没有自建生词。做真题阅读时遇到生词、短语或熟词僻义，切到「批量粘贴导入」或「单个录入」即可立刻接入 FSRS。
              </p>
            ) : (
              <>
                <div className="cw-manage-bar">
                  <span className="muted">共 {customWords.length} 个自定义生词，已全部并入图鉴与 FSRS 调度</span>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() =>
                      launchFsrsForIds(
                        customWords.slice(0, 30).map((w) => w.id),
                        "自由生词本 · FSRS 复习",
                      )
                    }
                  >
                    用 FSRS 复习生词 <ArrowRight size={16} />
                  </button>
                </div>
                <ul className="cw-list">
                  {customWords.map((cw) => {
                    const card = cards[cw.id];
                    const st = card ? (isMastered(card) ? "已掌握" : "FSRS 复习中") : "未学习";
                    return (
                      <li key={cw.id} className="cw-item">
                        <button
                          type="button"
                          className="cw-item-main"
                          onClick={() => {
                            onClose();
                            openWord(cw.id);
                          }}
                        >
                          <div className="cw-item-head">
                            <b lang="en">{cw.word}</b>
                            {cw.pos && <span className="pos">{cw.pos}</span>}
                            {cw.source && <span className="chip">{cw.source}</span>}
                            <span className={`chip chip-status ${st === "已掌握" ? "is-done" : ""}`}>{st}</span>
                          </div>
                          <small>{cw.zh}</small>
                        </button>
                        <div className="cw-item-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => startEditing(cw)}
                            aria-label={`编辑 ${cw.word}`}
                            title="编辑"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => {
                              if (editingId === cw.id) resetSingleForm();
                              removeCustomWord(cw.id);
                              toast(`已删除自定义生词：${cw.word}`);
                            }}
                            aria-label={`删除 ${cw.word}`}
                            title="删除"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}
