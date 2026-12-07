import { ArrowRight, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useAtlas } from "../atlas/context";
import type { Accent } from "../atlas/types";
import { mediaUrl } from "../lib/media";
import { store } from "../store/store";

const LEVELS = [
  ["A2", "基础", "从具体、熟悉的词开始"],
  ["B1", "进阶", "建立稳定的词义联想"],
  ["B2", "中高", "加强多义词与辨析"],
  ["C1", "高级", "挑战抽象词与复杂用法"],
];

export function Onboarding() {
  const atlas = useAtlas();
  const [level, setLevel] = useState(1);
  const [goal, setGoal] = useState(20);
  const [accent, setAccent] = useState<Accent>(() => store.get().settings.accent);
  const [spell, setSpell] = useState<boolean>(() => store.get().settings.spell);
  const finish = () =>
    store.settings({
      onboarded: true,
      startLevel: Math.max(0, atlas.cefr.indexOf(LEVELS[level][0])),
      dailyNew: goal,
      accent,
      spell,
    });
  const skip = () => store.settings({ onboarded: true });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        skip();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="onboard" role="dialog" aria-modal="true" aria-label="欢迎">
      <div className="onboard-card">
        <button type="button" className="onboard-skip" onClick={skip} aria-label="跳过引导，先逛逛">
          <span>先逛逛</span>
          <X size={16} />
        </button>
        <div className="onboard-art-wrap">
          <img className="onboard-art" src={mediaUrl("brand/hero.webp") ?? undefined} alt="" />
        </div>
        <div className="onboard-body">
          <p className="eyebrow">欢迎来到词光</p>
          <h1 className="display">
            {atlas.count.toLocaleString()} 颗星，
            <br />
            等你一颗颗点亮。
          </h1>
          <fieldset>
            <legend>你从哪里出发？</legend>
            <div className="choice-grid">
              {LEVELS.map(([code, name, desc], i) => (
                <button key={code} type="button" className={`choice ${level === i ? "is-on" : ""}`} onClick={() => setLevel(i)} aria-pressed={level === i}>
                  <span className={`chip chip-level lv-${code}`}>{code}</span>
                  <b>{name}</b>
                  <small>{desc}</small>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>每天点亮几颗新星？</legend>
            <div className="segmented segmented-wide">
              {[10, 20, 30, 50, 80].map((n) => (
                <button key={n} type="button" className={goal === n ? "is-on" : ""} onClick={() => setGoal(n)} aria-pressed={goal === n}>
                  {n} 颗{n === 20 ? " · 推荐" : ""}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>答题方式</legend>
            <div className="segmented segmented-wide">
              <button type="button" className={!spell ? "is-on" : ""} onClick={() => setSpell(false)} aria-pressed={!spell}>
                免拼写 · 纯认读（推荐）
              </button>
              <button type="button" className={spell ? "is-on" : ""} onClick={() => setSpell(true)} aria-pressed={spell}>
                含拼写 · 读写全练
              </button>
            </div>
          </fieldset>
          <fieldset>
            <legend>偏好哪种发音？</legend>
            <div className="segmented segmented-wide">
              <button type="button" className={accent === "uk" ? "is-on" : ""} onClick={() => setAccent("uk")} aria-pressed={accent === "uk"}>
                英式发音 (UK)
              </button>
              <button type="button" className={accent === "us" ? "is-on" : ""} onClick={() => setAccent("us")} aria-pressed={accent === "us"}>
                美式发音 (US)
              </button>
            </div>
          </fieldset>
          <button type="button" className="btn btn-primary btn-xl" onClick={finish}>
            出发 <ArrowRight size={20} />
          </button>
          <p className="muted">不用注册即可开始。进度默认保存在本机，也可随时在「我的」里修改设置或登录云端同步。</p>
        </div>
      </div>
    </div>
  );
}
