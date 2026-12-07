from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LOCAL = ROOT / ".local"
PUBLIC = ROOT / "public"
CATALOG_OUT = PUBLIC / "redbook" / "catalog.json"
ZIP_OUT = PUBLIC / "resources" / "vocab-media.zip"
SAMPLE_UPGRADE_DIR = LOCAL / "image-audit" / "sample-upgrade-20261201"
SEMANTIC_LEDGER = LOCAL / "image-audit" / "semantic-promo-20261201" / "approved-matches.json"
NORMALIZED_GEN_DIR = LOCAL / "image-audit" / "semantic-promo-20261201" / "normalized"


def replace_once(path: Path, old: str, new: str) -> None:
    text = path.read_text(encoding="utf-8")
    if new and new in text:
        return
    if not new and old not in text:
        return
    count = text.count(old)
    if count != 1:
        raise RuntimeError(f"{path}: expected one anchor, found {count}: {old[:90]!r}")
    path.write_text(text.replace(old, new, 1), encoding="utf-8")


def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path: Path, value) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def package_sample() -> dict:
    source_catalog = read_json(LOCAL / "catalog.json")
    sample_rows = read_json(LOCAL / "redbook-2027" / "words.sample-100.json")
    media_map = read_json(LOCAL / "media-map.json")
    atlas_index = read_json(PUBLIC / "atlas" / "index.json")

    if len(source_catalog.get("words", [])) != 100 or len(sample_rows) != 100:
        raise RuntimeError("The approved Redbook sample must contain exactly 100 words.")

    sample_by_id = {row["id"]: row for row in sample_rows}
    atlas_by_word = {row[1].lower(): row for row in atlas_index["words"]}
    topics = atlas_index["topics"]
    cefr = atlas_index["cefr"]
    fallback_topic = next((i for i, row in enumerate(topics) if row[0] == "thinking"), 0)
    fallback_cefr = next((i for i, label in enumerate(cefr) if label == "B1"), 2)

    words = []
    seen_ids = set()
    seen_words = set()
    for item in source_catalog["words"]:
        sample = sample_by_id.get(item["id"])
        if not sample:
            raise RuntimeError(f"Missing verified sample metadata for {item['id']}")
        seq = int(item["seq"])
        if seq < 1 or seq > 100:
            raise RuntimeError(f"Sample sequence out of range: {seq}")
        word = item["word"].strip()
        if item["id"] in seen_ids or word.lower() in seen_words:
            raise RuntimeError(f"Duplicate sample word or id: {word}")
        seen_ids.add(item["id"])
        seen_words.add(word.lower())

        atlas_row = atlas_by_word.get(word.lower())
        words.append({
            "id": item["id"],
            "seq": seq,
            "word": word,
            "pos": sample.get("pos") or "n.",
            "meaning": sample.get("core_meaning_zh") or item.get("meaning", ""),
            "ipa_uk": sample.get("ipa_uk") or item.get("phonetic", ""),
            "ipa_us": sample.get("ipa_us") or "",
            "sentence": item.get("sentence") or "",
            "translation": item.get("translation") or "",
            "hint": item.get("hint") or "",
            "cefr": atlas_row[4] if atlas_row else fallback_cefr,
            "topic": atlas_row[5] if atlas_row else fallback_topic,
        })

    words.sort(key=lambda row: row["seq"])
    if [row["seq"] for row in words] != list(range(1, 101)):
        raise RuntimeError("Sample sequence must be exactly 1..100.")

    catalog = {
        "schemaVersion": 1,
        "id": source_catalog["id"],
        "name": source_catalog["name"],
        "count": 100,
        "examples": sum(bool(row["sentence"]) for row in words),
        "illustrated": 100,
        "topics": topics,
        "cefr": cefr,
        "words": words,
    }
    write_json(CATALOG_OUT, catalog)
    return catalog


def resolve_sample_image(word: dict, media_map: dict, ledger_by_seq: dict) -> tuple[Path, str]:
    """Resolve the best verified illustration for a sample word (512x512 WebP first, legacy SVG fallback)."""
    seq = int(word["seq"])
    custom_webp = SAMPLE_UPGRADE_DIR / f"{seq:03d}-{word['word'].lower()}.webp"
    if custom_webp.is_file():
        return custom_webp, f"redbook/images/{seq:03d}.webp"

    approved = ledger_by_seq.get(seq)
    if approved:
        if approved.get("source") == "designfuchen/word-atlas":
            atlas_path = ROOT / approved["localPath"]
            if atlas_path.is_file():
                return atlas_path, f"redbook/images/{seq:03d}.webp"
        normalized = NORMALIZED_GEN_DIR / f"{word['id']}.webp"
        if normalized.is_file():
            return normalized, f"redbook/images/{seq:03d}.webp"
        direct = ROOT / approved["localPath"]
        if direct.is_file() and direct.suffix.lower() == ".webp":
            return direct, f"redbook/images/{seq:03d}.webp"

    mapping = media_map.get(str(seq))
    if not mapping:
        raise RuntimeError(f"Missing media map for sample sequence {seq}")
    image = LOCAL / mapping["image"]
    if not image.is_file():
        raise RuntimeError(f"Missing illustration: {image}")
    return image, f"redbook/images/{seq:03d}.svg"


def build_media_zip(catalog: dict) -> dict:
    media_map = read_json(LOCAL / "media-map.json")
    ledger_by_seq: dict[int, dict] = {}
    if SEMANTIC_LEDGER.is_file():
        ledger = read_json(SEMANTIC_LEDGER)
        for item in ledger.get("approved", []):
            if item.get("sampleSeq") is not None:
                ledger_by_seq[int(item["sampleSeq"])] = item

    topic_names = ["arts", "city", "daily", "economy", "education", "emotion", "environment", "government", "health", "history", "media", "nature", "science", "society", "sport", "technology", "thinking", "travel", "work"]
    brand_names = ["hero.webp", "empty.webp", "listen.webp", "typing.webp"] + ["topic-" + name + ".webp" for name in topic_names]
    cue_names = [
        "correct", "wrong", "flip", "page", "complete", "streak",
        "start", "tap", "key", "twinkle", "fly", "ignite",
    ]
    ambience_names = ["stars", "rain", "sea", "forest", "fire", "voyage", "cafe"]

    assets: list[tuple[Path, str]] = []
    for name in brand_names:
        path = PUBLIC / "brand" / name
        if not path.is_file():
            raise RuntimeError(f"Missing brand asset: {path}")
        assets.append((path, f"brand/{name}"))

    for name in cue_names + [f"amb-{item}" for item in ambience_names]:
        path = PUBLIC / "sfx" / f"{name}.mp3"
        if not path.is_file():
            raise RuntimeError(f"Missing sound asset: {path}")
        assets.append((path, f"sfx/{name}.mp3"))

    webp_images = 0
    svg_images = 0
    for word in catalog["words"]:
        seq = word["seq"]
        mapping = media_map.get(str(seq))
        if not mapping:
            raise RuntimeError(f"Missing media map for sample sequence {seq}")
        image, arcname = resolve_sample_image(word, media_map, ledger_by_seq)
        if arcname.endswith(".webp"):
            webp_images += 1
        else:
            svg_images += 1
        assets.append((image, arcname))
        for accent in ("uk", "us"):
            audio = LOCAL / mapping[accent]
            if not audio.is_file():
                raise RuntimeError(f"Missing {accent} audio for sequence {seq}: {audio}")
            head = audio.read_bytes()[:4]
            is_mp3 = head[:3] == b"ID3" or (len(head) >= 2 and head[0] == 0xFF and (head[1] & 0xE0) == 0xE0)
            if not is_mp3:
                raise RuntimeError(f"Unexpected audio format: {audio}")
            assets.append((audio, f"redbook/audio/{seq}-{accent}.mp3"))

    manifest = {
        "packVersion": 1,
        "datasetId": catalog["id"],
        "wordCount": len(catalog["words"]),
        "imageCount": 100,
        "imageFormat": "webp" if webp_images == 100 else ("mixed" if webp_images > 0 else "svg"),
        "webpImageCount": webp_images,
        "svgImageCount": svg_images,
        "pronunciationCount": 200,
        "brandAssetCount": len(brand_names),
        "soundEffectCount": len(cue_names) + len(ambience_names),
        "assetCount": len(assets),
    }

    ZIP_OUT.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(ZIP_OUT, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for path, arcname in assets:
            archive.write(path, arcname)
        archive.writestr("media-manifest.json", json.dumps(manifest, ensure_ascii=False))

    digest = hashlib.sha256(ZIP_OUT.read_bytes()).hexdigest()
    return {
        **manifest,
        "zipPath": str(ZIP_OUT),
        "zipBytes": ZIP_OUT.stat().st_size,
        "sha256": digest,
    }


def patch_sources() -> None:
    app = ROOT / "src" / "App.tsx"
    replace_once(app, 'import { loadOpenAtlas, loadPrivateAtlas } from "./atlas/data";',
                 'import { loadPrivateAtlas } from "./atlas/data";')
    replace_once(app, '  const [open, setOpen] = useState<Atlas | null>(null);\n', "")
    replace_once(app, '  const dataset = useStore((s) => s.settings.dataset);\n', "")
    old_effect = '''  useEffect(() => {
    let alive = true;
    void (async () => {
      // 开放图鉴是可选数据源：缺失时仍然用红宝书私有词库启动。
      let openAtlas: Atlas | null = null;
      try {
        openAtlas = await loadOpenAtlas();
      } catch {
        openAtlas = null;
      }
      if (!alive) return;
      setOpen(openAtlas);
      let privAtlas: Atlas | null = null;
      try {
        privAtlas = await loadPrivateAtlas(openAtlas);
      } catch {
        privAtlas = null;
      }
      if (!alive) return;
      setPriv(privAtlas);
      // 私有词库可用但开放图鉴缺失时，把数据集设置纠正到私有词库，保持界面与实际一致。
      if (!openAtlas && privAtlas && store.get().settings.dataset === "open") {
        store.settings({ dataset: "private" });
      }
      if (!openAtlas && !privAtlas) setError("没有可用的词库：请确认词库数据已放置到对应位置后重新加载。");
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const next = (dataset === "private" && priv) || open || priv;
    if (next && next !== atlas) {
      store.useDataset(next.id);
      setAtlas(next);
    }
  }, [dataset, open, priv, atlas]);
'''
    new_effect = '''  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const sample = await loadPrivateAtlas();
        if (!alive) return;
        setPriv(sample);
        if (store.get().settings.dataset !== "private") {
          store.settings({ dataset: "private" });
        }
        store.useDataset(sample.id);
        setAtlas(sample);
      } catch {
        if (alive) setError("红宝书 100 词样板加载失败：请检查媒体资源包是否完整后重新加载。");
      }
    })();
    return () => {
      alive = false;
    };
  }, []);
'''
    replace_once(app, old_effect, new_effect)
    replace_once(app, '{route.page === "qa" && <QaReview />}', '{route.page === "qa" && import.meta.env.DEV && <QaReview />}')
    replace_once(app, '  const focus = route.page === "learn" || route.page === "qa";', '  const focus = route.page === "learn" || (route.page === "qa" && import.meta.env.DEV);')

    data = ROOT / "src" / "atlas" / "data.ts"
    text = data.read_text(encoding="utf-8")
    text = text.replace('import { expansionToWords, type ExpansionBatch } from "./expansion";\n', "")
    if 'import { loadMediaPack, mediaUrl } from "../lib/media";' not in text:
        text = text.replace('import { MEDIA } from "./types";\n', 'import { MEDIA } from "./types";\nimport { loadMediaPack, mediaUrl } from "../lib/media";\n')
    marker = "/** Rows from the legacy private catalog served only by the local dev server. */"
    if marker in text:
        text = text[:text.index(marker)] + '''interface RedbookWord {
  id: string;
  seq: number;
  word: string;
  pos: string;
  meaning: string;
  ipa_uk: string;
  ipa_us: string;
  sentence: string;
  translation: string;
  hint: string;
  cefr: number;
  topic: number;
}

interface RedbookCatalog {
  schemaVersion: number;
  id: string;
  name: string;
  count: number;
  examples: number;
  illustrated: number;
  topics: [string, string][];
  cefr: string[];
  words: RedbookWord[];
}

/** The deployed app intentionally exposes only the approved 100-word sample. */
export async function loadPrivateAtlas(): Promise<Atlas> {
  const base = import.meta.env.BASE_URL;
  const [response] = await Promise.all([
    fetch(base + "redbook/catalog.json", { cache: "no-cache" }),
    loadMediaPack(),
  ]);
  if (!response.ok) throw new Error("红宝书样板加载失败（" + response.status + "）");
  const catalog = (await response.json()) as RedbookCatalog;
  if (catalog.schemaVersion !== 1 || catalog.id !== "redbook-2027-sample-100" || catalog.words.length !== 100) {
    throw new Error("线上词库不是经过核验的 100 词样板。");
  }

  const entries = new Map<string, Entry>();
  const seen = new Set<string>();
  const words: WordRef[] = catalog.words.map((word, order) => {
    if (!word.id || !word.word || seen.has(word.id)) throw new Error("样板词条 ID 缺失或重复。");
    seen.add(word.id);
    const image = mediaUrl("redbook/images/" + String(word.seq).padStart(3, "0") + ".svg");
    const uk = mediaUrl("redbook/audio/" + word.seq + "-uk.mp3");
    const us = mediaUrl("redbook/audio/" + word.seq + "-us.mp3");
    if (!image || !uk || !us) throw new Error("词条 " + word.word + " 的插画或发音资源不完整。");

    const media = MEDIA.img | MEDIA.uk | MEDIA.us;
    const topicName = catalog.topics[word.topic]?.[0] ?? "thinking";
    entries.set(word.id, {
      id: word.id,
      w: word.word,
      uk: word.ipa_uk,
      us: word.ipa_us,
      senses: [{ pos: word.pos, zh: word.meaning, en: "" }],
      ex: word.sentence ? [{ en: word.sentence, zh: word.translation }] : [],
      col: [],
      fam: [],
      syn: [],
      ant: [],
      tip: word.hint,
      cefr: catalog.cefr[word.cefr] ?? "B1",
      topic: topicName,
      m: media,
      media: { img: image, uk, us },
    });
    return {
      id: word.id,
      word: word.word,
      zh: (word.pos + " " + word.meaning).trim(),
      ipa: word.ipa_uk || word.ipa_us,
      cefr: word.cefr,
      topic: word.topic,
      media,
      order,
    };
  });

  const byId = new Map(words.map((word) => [word.id, word]));
  return {
    id: catalog.id,
    name: catalog.name,
    kind: "private",
    count: words.length,
    examples: words.reduce((total, word) => total + (entries.get(word.id)?.ex.length ?? 0), 0),
    illustrated: words.filter((word) => word.media & MEDIA.img).length,
    topics: catalog.topics,
    cefr: catalog.cefr,
    words,
    byId,
    peek: (id) => entries.get(id),
    entry: async (id) => {
      const entry = entries.get(id);
      if (!entry) throw new Error("没有找到词条 " + id);
      return entry;
    },
    img: (ref) => entries.get(ref.id)?.media?.img ?? null,
    audio: (ref, kind) => entries.get(ref.id)?.media?.[kind] ?? null,
  };
}
'''
    elif "export async function loadPrivateAtlas(): Promise<Atlas>" not in text:
        raise RuntimeError("Could not locate the private atlas loader to replace.")
    data.write_text(text, encoding="utf-8")

    sound = ROOT / "src" / "lib" / "sound.ts"
    sound_text = sound.read_text(encoding="utf-8")
    old_base = "const BASE = " + chr(96) + chr(36) + chr(123) + "import.meta.env.BASE_URL}sfx/" + chr(96) + ";\n"
    if old_base in sound_text:
        sound_text = sound_text.replace(old_base, 'import { mediaUrl } from "./media";\n', 1)
    elif 'import { mediaUrl } from "./media";' not in sound_text:
        raise RuntimeError("Could not locate the sound asset base path.")
    old_load = '''    p = c
      ? fetch(BASE + file)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
          .then((b) => c.decodeAudioData(b))
          .catch(() => null)
      : Promise.resolve(null);
'''
    new_load = '''    const source = mediaUrl("sfx/" + file);
    p = c && source
      ? fetch(source)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
          .then((b) => c.decodeAudioData(b))
          .catch(() => null)
      : Promise.resolve(null);
'''
    if new_load not in sound_text:
        if old_load not in sound_text:
            raise RuntimeError("Could not locate the sound loader.")
        sound_text = sound_text.replace(old_load, new_load, 1)
    sound.write_text(sound_text, encoding="utf-8")

    tick = chr(96)
    dollar_open = chr(36) + chr(123)
    today = ROOT / "src" / "pages" / "Today.tsx"
    replace_once(today, 'import { cue } from "../lib/sound";\n', 'import { cue } from "../lib/sound";\nimport { mediaUrl } from "../lib/media";\n')
    replace_once(today, 'const BRAND = ' + tick + dollar_open + 'import.meta.env.BASE_URL}brand' + tick + ';\n\n', "")
    old_today_img = '<img className="journey-art" src={' + tick + dollar_open + 'BRAND}/hero.webp' + tick + '} alt="" fetchPriority="high" />'
    replace_once(today, old_today_img, '<img className="journey-art" src={mediaUrl("brand/hero.webp") ?? undefined} alt="" fetchPriority="high" />')
    old_topic_img = '<img src={' + tick + dollar_open + 'BRAND}/topic-' + dollar_open + 'key}.webp' + tick + '} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />'
    replace_once(today, old_topic_img, '<img src={mediaUrl("brand/topic-" + key + ".webp") ?? undefined} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />')

    onboarding = ROOT / "src" / "pages" / "Onboarding.tsx"
    replace_once(onboarding, 'import { useAtlas } from "../atlas/context";\n', 'import { useAtlas } from "../atlas/context";\nimport { mediaUrl } from "../lib/media";\n')
    old_onboarding_img = '<img className="onboard-art" src={' + tick + dollar_open + 'import.meta.env.BASE_URL}brand/hero.webp' + tick + '} alt="" />'
    replace_once(onboarding, old_onboarding_img, '<img className="onboard-art" src={mediaUrl("brand/hero.webp") ?? undefined} alt="" />')

    practice = ROOT / "src" / "pages" / "Practice.tsx"
    replace_once(practice, 'import { cue } from "../lib/sound";\n', 'import { cue } from "../lib/sound";\nimport { mediaUrl } from "../lib/media";\n')
    old_practice_img = '<img src={' + tick + dollar_open + 'import.meta.env.BASE_URL}brand/' + dollar_open + 'mode === "dictation" ? "listen" : "typing"}.webp' + tick + '} alt="" />'
    new_practice_img = '<img src={mediaUrl("brand/" + (mode === "dictation" ? "listen" : "typing") + ".webp") ?? undefined} alt="" />'
    replace_once(practice, old_practice_img, new_practice_img)

    atlas_page = ROOT / "src" / "pages" / "Atlas.tsx"
    replace_once(atlas_page, 'import { useAtlas } from "../atlas/context";\n', 'import { useAtlas } from "../atlas/context";\nimport { mediaUrl } from "../lib/media";\n')
    old_atlas_img = '<img src={' + tick + dollar_open + 'import.meta.env.BASE_URL}brand/empty.webp' + tick + '} alt="" />'
    replace_once(atlas_page, old_atlas_img, '<img src={mediaUrl("brand/empty.webp") ?? undefined} alt="" />')

    me = ROOT / "src" / "pages" / "Me.tsx"
    old_dataset = '''          {privateAvailable && (
            <Field label="词库" hint="红宝书样板与学习记录仅保存在本机，不会被打包发布。">
              <div className="segmented">
                <button className={settings.dataset === "open" ? "is-on" : ""} onClick={() => set({ dataset: "open" })}>
                  开放图鉴
                </button>
                <button className={settings.dataset === "private" ? "is-on" : ""} onClick={() => set({ dataset: "private" })}>
                  红宝书 100 词样板
                </button>
              </div>
            </Field>
          )}
          <Field label="图片 QA 审核" hint="逐张过目扩充批次的场景图，标记合格或退回；结果同步到本地管线，供人工语义 QA 使用。">
            <a className="btn btn-ghost" href="#/qa">
              进入审核台
            </a>
          </Field>
'''
    new_dataset = '''          {privateAvailable && (
            <Field label="当前词库" hint="线上仅开放经过核验的 100 词样板；其他扩充词暂未开放。">
              <p className="muted">2027 红宝书 · 100 词样板</p>
            </Field>
          )}
          {import.meta.env.DEV && (
            <Field label="图片 QA 审核" hint="逐张过目扩充批次的场景图，标记合格或退回；结果同步到本地管线，供人工语义 QA 使用。">
              <a className="btn btn-ghost" href="#/qa">
                进入审核台
              </a>
            </Field>
          )}
'''
    replace_once(me, old_dataset, new_dataset)

    about = ROOT / "src" / "pages" / "About.tsx"
    replace_once(about,
        '词光 Visual Vocab 以 2027 版考研英语《红宝书》为目标词库，当前已整理 {atlas.count.toLocaleString()} 个词条。每个词一幅记忆图、精简释义和例句，配发音与易混提示，用 FSRS 间隔复习安排巩固。学会一个，就在你的星图上点亮一颗星。',
        '词光 Visual Vocab 以 2027 版考研英语《红宝书》为目标词库，当前线上开放 {atlas.count.toLocaleString()} 个经核验的样板词条。每个词配有原创记忆插画、精简释义、例句和英美发音，并用 FSRS 间隔复习安排巩固。学会一个，就在你的星图上点亮一颗星。')
    replace_once(about,
        '它免费、本地运行、无需注册。代码以 MIT 开源；红宝书词条与学习记录仅保存在你的设备上，不对外分发。',
        '学习记录保存在当前浏览器本地，可随时导出备份。线上只发布这 100 个样板词及其配套媒体；完整红宝书资料和未审核扩充批次均未发布。')

    store = ROOT / "src" / "store" / "store.ts"
    replace_once(store, '  dataset: "open",\n', '  dataset: "private",\n')

    index_html = ROOT / "index.html"
    replace_once(index_html,
        '<meta name="description" content="2027 版考研英语红宝书词库，看图记词：每个词一幅记忆图、例句与发音，FSRS 间隔复习把词记牢。本地运行、免费开源、无需注册。" />',
        '<meta name="description" content="词光 Visual Vocab：2027 版考研英语红宝书 100 词样板，看图记词、英美发音与 FSRS 间隔复习。" />')
    replace_once(index_html,
        '<meta property="og:description" content="2027 版考研英语红宝书词库，每个词一幅记忆图。学会一个，就点亮一颗星。免费、开源、无需注册。" />',
        '<meta property="og:description" content="100 个经核验的红宝书样板词，原创记忆插画、英美发音与 FSRS 间隔复习。" />')
    index_text = index_html.read_text(encoding="utf-8")
    apple_link = '    <link rel="apple-touch-icon" href="%BASE_URL%resources/icon-180.png" />\n'
    if apple_link not in index_text:
        index_text = index_text.replace("  </head>", apple_link + "  </head>", 1)
        index_html.write_text(index_text, encoding="utf-8")

    manifest = {
        "name": "词光 Visual Vocab · 一词一画，牢记考研词汇",
        "short_name": "词光",
        "description": "2027 版考研英语红宝书 100 词样板，看图记词、英美发音与 FSRS 间隔复习。学习进度保存在本地浏览器。",
        "id": "/",
        "start_url": "/",
        "scope": "/",
        "display": "standalone",
        "orientation": "portrait-primary",
        "background_color": "#0D1120",
        "theme_color": "#0D1120",
        "lang": "zh-CN",
        "icons": [
            {"src": "/resources/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
            {"src": "/resources/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"}
        ],
    }
    write_json(PUBLIC / "manifest.webmanifest", manifest)

    sw = PUBLIC / "sw.js"
    sw_text = sw.read_text(encoding="utf-8").replace('const VERSION = "vv-1";', 'const VERSION = "vv-2";')
    route_anchor = '''  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(cacheFirst(req, SHELL_CACHE));
    return;
  }
'''
    route_new = route_anchor + '''  if (url.pathname.startsWith("/resources/") || url.pathname.startsWith("/redbook/")) {
    event.respondWith(cacheFirst(req, SHELL_CACHE));
    return;
  }
'''
    if route_new not in sw_text:
        if route_anchor not in sw_text:
            raise RuntimeError("Could not locate the service-worker asset route.")
        sw_text = sw_text.replace(route_anchor, route_new, 1)
    sw.write_text(sw_text, encoding="utf-8")

    media_source = ROOT / "src" / "lib" / "media.ts"
    media_source.write_text('''import { unzipSync } from "fflate";

const BASE = import.meta.env.BASE_URL;
const BRAND_ASSETS = ["brand/hero.webp", "brand/empty.webp", "brand/listen.webp", "brand/typing.webp"];
const TOPICS = ["arts", "city", "daily", "economy", "education", "emotion", "environment", "government", "health", "history", "media", "nature", "science", "society", "sport", "technology", "thinking", "travel", "work"];
const CUES = ["correct", "wrong", "flip", "page", "complete", "streak", "start", "tap", "key", "twinkle", "fly", "ignite"];
const AMBIENCE = ["stars", "rain", "sea", "forest", "fire", "voyage", "cafe"];

let media: Map<string, string> | null = null;
let loading: Promise<void> | null = null;

/** Load and validate the deliberately small public media pack once per browser session. */
export async function loadMediaPack(): Promise<void> {
  if (media) return;
  if (!loading) {
    loading = (async () => {
      const response = await fetch(BASE + "resources/vocab-media.zip", { cache: "force-cache" });
      if (!response.ok) throw new Error("媒体资源包加载失败（" + response.status + "）");
      const files = unzipSync(new Uint8Array(await response.arrayBuffer()));
      const manifestBytes = files["media-manifest.json"];
      if (!manifestBytes) throw new Error("媒体资源包缺少清单。");
      const manifest = JSON.parse(new TextDecoder().decode(manifestBytes)) as {
        packVersion: number;
        datasetId: string;
        wordCount: number;
        imageCount: number;
        pronunciationCount: number;
      };
      if (
        manifest.packVersion !== 1 ||
        manifest.datasetId !== "redbook-2027-sample-100" ||
        manifest.wordCount !== 100 ||
        manifest.imageCount !== 100 ||
        manifest.pronunciationCount !== 200
      ) {
        throw new Error("媒体资源包与 100 词样板版本不匹配。");
      }

      const required = [
        ...BRAND_ASSETS,
        ...TOPICS.map((name) => "brand/topic-" + name + ".webp"),
        ...CUES.map((name) => "sfx/" + name + ".mp3"),
        ...AMBIENCE.map((name) => "sfx/amb-" + name + ".mp3"),
        ...Array.from({ length: 100 }, (_, i) => "redbook/images/" + String(i + 1).padStart(3, "0") + ".svg"),
        ...Array.from({ length: 100 }, (_, i) => "redbook/audio/" + (i + 1) + "-uk.mp3"),
        ...Array.from({ length: 100 }, (_, i) => "redbook/audio/" + (i + 1) + "-us.mp3"),
      ];
      const missing = required.filter((name) => !files[name]);
      if (missing.length) throw new Error("媒体资源包缺少 " + missing.length + " 个文件。");

      const next = new Map<string, string>();
      for (const [name, bytes] of Object.entries(files)) {
        if (name.endsWith("/") || name === "media-manifest.json") continue;
        const type = name.endsWith(".svg")
          ? "image/svg+xml"
          : name.endsWith(".webp")
            ? "image/webp"
            : name.endsWith(".mp3")
              ? "audio/mpeg"
              : "application/octet-stream";
        const buffer = new ArrayBuffer(bytes.byteLength);
        new Uint8Array(buffer).set(bytes);
        next.set(name, URL.createObjectURL(new Blob([buffer], { type })));
      }
      media = next;
    })().catch((error) => {
      loading = null;
      throw error;
    });
  }
  await loading;
}

/** Resolve a packed media path after loadMediaPack has completed. */
export function mediaUrl(path: string): string | null {
  return media?.get(path) ?? null;
}
''', encoding="utf-8")

    package_path = ROOT / "package.json"
    package = read_json(package_path)
    package.setdefault("dependencies", {})["fflate"] = "^0.8.2"
    write_json(package_path, package)

    gitignore = ROOT / ".gitignore"
    gi = gitignore.read_text(encoding="utf-8")
    for entry in ["public/redbook/", "public/resources/icon-*.png"]:
        if entry not in gi:
            gi = gi.rstrip() + "\n" + entry + "\n"
    gitignore.write_text(gi, encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--pack-only",
        action="store_true",
        help="Rebuild public/redbook/catalog.json and public/resources/vocab-media.zip without running source patches.",
    )
    args = parser.parse_args()

    catalog = package_sample()
    summary = build_media_zip(catalog)
    if args.pack_only:
        print(json.dumps({
            "catalogPath": str(CATALOG_OUT),
            "wordCount": len(catalog["words"]),
            "uniqueIds": len({word["id"] for word in catalog["words"]}),
            "catalogBytes": CATALOG_OUT.stat().st_size,
            "mediaPack": summary,
            "sourcePatches": "skipped (--pack-only)",
        }, ensure_ascii=False, indent=2))
        return

    patch_sources()

    for name in ["icon-180.png", "icon-192.png", "icon-512.png"]:
        source_icon = PUBLIC / name
        if not source_icon.is_file():
            raise RuntimeError(f"Missing PWA icon: {source_icon}")
        target_icon = PUBLIC / "resources" / name
        target_icon.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source_icon, target_icon)

    staging = LOCAL / "appdeploy-public"
    if staging.exists():
        shutil.rmtree(staging)
    for rel in ["favicon.svg", "manifest.webmanifest", "sw.js", "resources/icon-180.png", "resources/icon-192.png", "resources/icon-512.png"]:
        target = staging / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(PUBLIC / rel, target)
    catalog_target = staging / "redbook" / "catalog.json"
    catalog_target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(CATALOG_OUT, catalog_target)
    zip_target = staging / "resources" / "vocab-media.zip"
    zip_target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(ZIP_OUT, zip_target)

    print(json.dumps({
        "catalogPath": str(CATALOG_OUT),
        "wordCount": len(catalog["words"]),
        "uniqueIds": len({word["id"] for word in catalog["words"]}),
        "catalogBytes": CATALOG_OUT.stat().st_size,
        "mediaPack": summary,
        "stagingPath": str(staging),
        "sourcePatches": "applied",
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
