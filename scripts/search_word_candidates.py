#!/usr/bin/env python3
"""Multi-source watermark-free open image candidate hunter for Visual Vocab (Wave 6+ / Wave 7 Rollout).

Searches open-licensed image APIs (zero API keys, zero CAPTCHA bypass):
  1. Openverse API (`https://api.openverse.org/v1/images/`) — spans Flickr CC, WordPress CC0,
     Rawpixel, Smithsonian, Cleveland Museum, Rijksmuseum, Stocksnap, Wikimedia.
  2. Wikimedia Commons API (`https://commons.wikimedia.org/w/api.php`) — high-res bitmaps,
     Featured Pictures, editorial photography, museum art with real extmetadata licenses.

Production Rollout Capabilities:
  - `--from-queue` pulls directly from `.local/image-audit/completion-queue-20261201/queue.json`
    with `--section`, `--offset`, `--limit`, synthesizing concise 2-3 word concrete visual search
    queries from each word's authored `scenePrompt` (with optional curated query overrides).
  - `--roster <json>` loads any custom/curated sprint roster.
  - `--workers 6` runs lock-free parallel downloads with polite per-host API rate-limiting and
    automatic retry backoff (staying safely inside Openverse's 100/min anonymous burst limit).
  - Hardened visual purity filters: rejects diagrams, text/document scans (>68% white page),
    letterbox black bars, multi-panel white/black collage grids, baked-in PNG checkerboards,
    logos, tiny images (<320px), extreme banners (>2.8:1), watermarked stock domains, non-open
    licenses, and perceptual duplicates (64-bit dHash Hamming distance < 10).
  - Renders crisp 4-word x 5-column (280x280 tile) Blind Jury contact sheets (`jury-sheet-01.png`..).
"""
from __future__ import annotations

import argparse
import io
import json
import re
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import requests
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
CATALOG_PATH = ROOT / ".local" / "redbook-2027" / "app-catalog-6529.json"
QUEUE_PATH = ROOT / ".local" / "image-audit" / "completion-queue-20261201" / "queue.json"
DEFAULT_OUT_DIR = ROOT / ".local" / "image-audit" / "showcase-24"

USER_AGENT = "VisualVocabShowcaseHunter/2.0 (https://github.com/visual-vocab; educational-dictionary-research)"

OPENVERSE_URL = "https://api.openverse.org/v1/images/"
WIKIMEDIA_URL = "https://commons.wikimedia.org/w/api.php"

# Thread-safe polite per-host rate limiters (Openverse anon burst = 100/min -> 0.65s spacing = ~92/min max)
_OV_LOCK = threading.Lock()
_OV_LAST_CALL = 0.0
_WM_LOCK = threading.Lock()
_WM_LAST_CALL = 0.0

BANNED_TITLE_RE = re.compile(
    r"\b(logo|icon|diagram|chart|graph|map|satellite|flag|coat of arms|emblem|seal|badge|poster|flyer|"
    r"brochure|newspaper|magazine|book cover|front cover|title page|manuscript|screenshot|collage|triptych|"
    r"grid|infographic|blueprint|schema|spreadsheet|table of|certificate|diploma|invoice|receipt|"
    r"letterhead|stamp|postage|postcard|coupon|ticket|menu|signage|road sign|street sign|warning sign|"
    r"plaque|wikipedia|wikimedia|clipart|clip art|vector|silhouette icon|qr code|barcode|license plate|"
    r"bumper|portable antiquities|caricature|cartoon|meme|comic strip|banner ad|advertisement|banned|"
    r"gravestone|tombstone|scale ruler|museum label)\b",
    re.IGNORECASE,
)
BANNED_DOMAIN_RE = re.compile(
    r"(shutterstock|gettyimages|alamy|istockphoto|dreamstime|123rf|depositphotos|vecteezy|"
    r"freepik|adobe\.com/stock|bigstock|pond5|canstockphoto)",
    re.IGNORECASE,
)
ALLOWED_LICENSE_RE = re.compile(
    r"^(cc0|pdm|public\s*domain|pd|by|by-sa|cc[- ]?by([- ]?sa)?(\s+\d(\.\d)?)?|cc0\s+\d(\.\d)?)$",
    re.IGNORECASE,
)
PREFERRED_OV_SOURCES = {
    "wordpress": 3,
    "stocksnap": 3,
    "flickr": 2,
    "rawpixel": 2,
    "smithsonian": 2,
    "clevelandmuseum": 2,
    "rijksmuseum": 2,
    "wikimedia": 1,
}

# Stop/style words stripped when auto-synthesizing 2-3 word concrete photo queries from `scenePrompt`
SCENE_STOP_WORDS = {
    "a", "an", "the", "of", "in", "on", "at", "to", "for", "with", "by", "from", "into", "onto",
    "over", "under", "beneath", "above", "below", "between", "through", "across", "around", "beside",
    "behind", "before", "after", "near", "against", "toward", "towards", "along", "inside", "outside",
    "upon", "while", "as", "and", "or", "but", "yet", "so", "that", "which", "who", "whose", "their",
    "its", "his", "her", "one", "two", "three", "four", "five", "six", "seven", "many", "several",
    "single", "lone", "small", "large", "big", "tiny", "tall", "short", "wide", "narrow", "long",
    "deep", "heavy", "thick", "thin", "clean", "crisp", "bright", "dark", "warm", "cool", "soft",
    "gentle", "gently", "calm", "calmly", "quiet", "quietly", "clear", "clearly", "sharp", "sharply",
    "bold", "vivid", "rich", "fresh", "smooth", "neat", "neatly", "tight", "tightly", "firm", "firmly",
    "steady", "slowly", "carefully", "proudly", "eager", "attentive", "smiling", "focused", "still",
    "warmly", "closely", "directly", "unmistakably", "dramatically", "gracefully", "peacefully",
    "golden", "ochre", "terracotta", "sage", "prussian", "blue", "green", "red", "yellow", "amber",
    "cream", "ivory", "pale", "slate", "muted", "white", "black", "gray", "grey", "brown", "silver",
    "sunlit", "sunlight", "light", "shadow", "shadows", "glow", "glowing", "gleaming", "glistening",
    "painted", "painterly", "gouache", "storybook", "editorial", "illustration", "vignette", "paper",
    "closeup", "close", "view", "shot", "overhead", "foreground", "background", "center", "centered",
    "left", "right", "top", "bottom", "side", "edge", "corner", "middle", "front", "back", "mid",
    "resting", "standing", "sitting", "leaning", "holding", "wearing", "looking", "gazing", "reaching",
    "turning", "moving", "showing", "featuring", "surrounded", "filled", "lined", "gathered", "placed",
    "wooden", "oak", "ceramic", "brass", "iron", "stone", "glass", "cloth", "linen", "leather",
    "figure", "figures", "person", "people", "hand", "hands", "arm", "arms", "face", "head", "eyes",
    "coat", "cloaks", "cloak", "sweater", "shirt", "jacket", "apron", "aprons", "table", "desk",
    "workbench", "room", "floor", "wall", "window", "sky", "air", "water", "ground", "path",
    "where", "when", "what", "how", "very", "just", "only", "also", "then", "here", "there",
    "sturdy", "ornate", "delicate", "elevated", "solitary", "confident", "determined", "serene",
    "vast", "silent", "grand", "vaulted", "slanting", "morning", "evening", "afternoon", "dusty",
    "jagged", "plump", "curved", "curving", "built", "dropped", "lifting", "wrapping", "framed",
    "rolled", "space", "exact", "solidly", "smoothly", "deeply", "briefly", "outward", "forward",
    "backward", "upward", "downward", "tabletop", "surface", "backdrop", "scene", "moment", "rows",
    "uniform", "matching", "classic", "vintage", "antique", "traditional", "simple", "plain",
    "young", "old", "older", "elder", "small", "little", "huge", "massive", "giant", "tallest",
    "iridescent", "shimmering", "radiant", "luminous", "sparkling", "brilliant", "vibrant",
    "dramatic", "intense", "heavy", "lightweight", "weathered", "polished", "carved", "painted",
    "slender", "narrow", "steep", "rough", "rocky", "sandy", "muddy", "wet", "dry", "cold", "hot",
}

CATEGORY_TO_ARCHETYPE = {
    "nature_environment": ("concrete_photo", "Real Photography / Nature"),
    "science_medical": ("concrete_photo", "Real Macro / Scientific Photography"),
    "concrete_or_concept_noun": ("concrete_photo", "Editorial / Real Photography"),
    "economy_work": ("concrete_photo", "Editorial Documentary Photography"),
    "law_civic": ("human_drama", "Editorial Photography or Dramatic Art"),
    "emotion_character": ("human_drama", "Expressive Portrait / Anime Drama"),
    "action_verb": ("human_drama", "Action Photography or Anime Storytelling"),
    "attribute_contrast": ("abstract_concept", "High-Contrast Photo or Conceptual Art"),
    "abstract_concept": ("abstract_concept", "Conceptual Art or Anime Metaphor"),
}


def polite_get(session: requests.Session, url: str, params: dict[str, Any], host_kind: str, timeout: int = 18) -> requests.Response | None:
    """Rate-limited GET with exponential retry backoff on 429/503."""
    global _OV_LAST_CALL, _WM_LAST_CALL
    min_gap = 0.65 if host_kind == "openverse" else 0.16
    lock = _OV_LOCK if host_kind == "openverse" else _WM_LOCK

    for attempt in range(3):
        with lock:
            now = time.monotonic()
            last = _OV_LAST_CALL if host_kind == "openverse" else _WM_LAST_CALL
            wait = min_gap - (now - last)
            if wait > 0:
                time.sleep(wait)
            if host_kind == "openverse":
                _OV_LAST_CALL = time.monotonic()
            else:
                _WM_LAST_CALL = time.monotonic()
        try:
            resp = session.get(url, params=params, timeout=timeout)
            if resp.status_code == 200:
                return resp
            if resp.status_code in (429, 502, 503, 504):
                retry_after = float(resp.headers.get("Retry-After", 2.0 * (attempt + 1)))
                time.sleep(min(retry_after, 12.0))
                continue
            return None
        except Exception:
            time.sleep(1.0 * (attempt + 1))
    return None


def strip_html(text: str) -> str:
    return re.sub(r"<[^>]+>", " ", text or "").strip()


def normalize_license(raw: str) -> str | None:
    s = strip_html(raw).strip()
    if not s:
        return None
    low = s.lower()
    if low in ("cc0", "pdm", "pd", "public domain") or "public domain" in low or "cc0" in low:
        return "CC0/PD"
    if "by-sa" in low:
        return "CC BY-SA"
    if re.search(r"\b(cc[- ]?)?by\b", low) and "nc" not in low and "nd" not in low:
        return "CC BY"
    if ALLOWED_LICENSE_RE.match(low):
        return s.upper()
    return None


def compute_dhash(im: Image.Image) -> int:
    gray = im.convert("L").resize((9, 8), Image.Resampling.BILINEAR)
    arr = np.asarray(gray, dtype=np.int16)
    diff = arr[:, 1:] > arr[:, :-1]
    bits = 0
    for b in diff.flatten():
        bits = (bits << 1) | int(b)
    return bits


def hamming_distance(a: int, b: int) -> int:
    return (a ^ b).bit_count()


def looks_like_collage_or_letterbox(rgb: Image.Image) -> bool:
    """Reject black letterbox frames, white-bordered multi-panel collages, or PNG checkerboard artifacts."""
    arr = np.asarray(rgb.resize((128, 128), Image.Resampling.BILINEAR), dtype=np.float32)
    gray = arr.mean(axis=2)

    # 1. Black letterbox top & bottom bars (or left & right bars)
    if gray[:10, :].mean() < 14 and gray[-10:, :].mean() < 14 and gray[24:-24, :].mean() > 40:
        return True
    if gray[:, :10].mean() < 14 and gray[:, -10:].mean() < 14 and gray[:, 24:-24].mean() > 40:
        return True

    # 2. Pure white outer border frame around collage/scan
    border_white = (
        (gray[:4, :] > 246).mean() > 0.92
        and (gray[-4:, :] > 246).mean() > 0.92
        and (gray[:, :4] > 246).mean() > 0.92
        and (gray[:, -4:] > 246).mean() > 0.92
    )
    if border_white:
        return True

    # 3. White interior grid divider lines typical of 2x2 / 3x3 / 4x4 collages
    mid_rows = gray[30:98, :]
    mid_cols = gray[:, 30:98]
    white_h_lines = int(((mid_rows > 246).mean(axis=1) > 0.94).sum())
    white_v_lines = int(((mid_cols > 246).mean(axis=0) > 0.94).sum())
    if white_h_lines >= 1 and white_v_lines >= 1:
        return True

    # 4. Baked-in light/dark gray PNG transparency checkerboard in corners
    corner = np.asarray(rgb.crop((0, 0, min(48, rgb.width), min(48, rgb.height))).convert("L"), dtype=np.float32)
    if corner.size >= 256:
        # Checkerboard has strong 2-value bimodal gray distribution around ~204 and ~255 with low color saturation
        c_rgb = np.asarray(rgb.crop((0, 0, min(48, rgb.width), min(48, rgb.height))), dtype=np.float32)
        chroma = float(np.abs(c_rgb[:, :, 0] - c_rgb[:, :, 1]).mean() + np.abs(c_rgb[:, :, 1] - c_rgb[:, :, 2]).mean())
        if chroma < 2.0:
            hi = float((corner > 240).mean())
            mid = float(((corner > 185) & (corner < 225)).mean())
            if hi > 0.35 and mid > 0.35 and (hi + mid) > 0.85:
                return True

    return False


def synthesize_queries(item: dict[str, Any]) -> list[str]:
    """Extract 5 crisp 2-word concrete visual search queries from queue item's `scenePrompt` + `word`."""
    scene = str(item.get("scenePrompt") or "")
    word = str(item.get("word") or "").strip().lower()
    pos = str(item.get("pos") or "").lower()

    tokens = re.findall(r"[A-Za-z]{4,}", scene.lower())
    content: list[str] = []
    seen_tok: set[str] = set()
    for t in tokens:
        if t in SCENE_STOP_WORDS or t.endswith("ly"):
            continue
        if t not in seen_tok:
            seen_tok.add(t)
            content.append(t)

    queries: list[str] = []
    # 1. Word + primary concrete subject noun first (huge accuracy boost for concrete nouns/verbs!)
    if word and len(word) >= 4 and ("n." in pos or "v." in pos or "adj." in pos):
        anchors = [t for t in content[:4] if t != word]
        if anchors:
            queries.append(f"{word} {anchors[0]}")
        if len(anchors) >= 2:
            queries.append(f"{word} {anchors[1]}")
    # 2. Pair distinct high-signal concrete visual nouns from the scenePrompt
    for i in range(0, min(len(content) - 1, 10), 2):
        q = f"{content[i]} {content[i + 1]}"
        if q not in queries:
            queries.append(q)
    for i in range(1, min(len(content) - 1, 9), 2):
        if len(queries) >= 5:
            break
        q = f"{content[i]} {content[i + 1]}"
        if q not in queries:
            queries.append(q)
    # 3. Single concrete anchor nouns as reliable fallback
    for tok in content[:5]:
        if len(queries) >= 6:
            break
        if tok not in queries:
            queries.append(tok)
    return queries[:6]


def search_openverse(session: requests.Session, query: str, page_size: int = 16) -> list[dict[str, Any]]:
    params = {
        "q": query,
        "page_size": str(page_size),
        "license": "cc0,pdm,by,by-sa",
        "mature": "false",
    }
    r = polite_get(session, OPENVERSE_URL, params, host_kind="openverse", timeout=18)
    if r is None:
        return []
    try:
        data = r.json()
    except Exception:
        return []

    out: list[dict[str, Any]] = []
    for row in data.get("results", []):
        url = str(row.get("url") or "").strip()
        if not url or BANNED_DOMAIN_RE.search(url):
            continue
        if re.search(r"\.(svg|gif|tif|tiff|pdf)(\?|$)", url, re.IGNORECASE):
            continue
        title = str(row.get("title") or "").strip()
        if BANNED_TITLE_RE.search(title):
            continue
        lic = normalize_license(str(row.get("license") or ""))
        if not lic:
            continue
        w = int(row.get("width") or 0)
        h = int(row.get("height") or 0)
        if w and h:
            if min(w, h) < 360:
                continue
            ratio = max(w, h) / max(1, min(w, h))
            if ratio > 2.6:
                continue
        src = str(row.get("source") or "openverse").lower()
        out.append({
            "provider": "openverse",
            "subSource": src,
            "priority": PREFERRED_OV_SOURCES.get(src, 1),
            "title": title[:120],
            "creator": str(row.get("creator") or "unknown")[:80],
            "license": lic,
            "originalUrl": url,
            "downloadUrl": url,
            "landingUrl": str(row.get("foreign_landing_url") or url),
            "query": query,
            "apiWidth": w,
            "apiHeight": h,
        })
    out.sort(key=lambda x: (-x["priority"], -(x["apiWidth"] * x["apiHeight"])))
    return out


def search_wikimedia(session: requests.Session, query: str, limit: int = 12) -> list[dict[str, Any]]:
    params = {
        "action": "query",
        "format": "json",
        "generator": "search",
        "gsrnamespace": "6",
        "gsrsearch": f"{query} filetype:bitmap",
        "gsrlimit": str(limit),
        "prop": "imageinfo",
        "iiprop": "url|size|mime|extmetadata",
        "iiurlwidth": "800",
    }
    r = polite_get(session, WIKIMEDIA_URL, params, host_kind="wikimedia", timeout=18)
    if r is None:
        return []
    try:
        pages = list((r.json().get("query") or {}).get("pages", {}).values())
    except Exception:
        return []

    pages.sort(key=lambda p: int(p.get("index", 999)))
    out: list[dict[str, Any]] = []
    for p in pages:
        title = str(p.get("title") or "").replace("File:", "").strip()
        if BANNED_TITLE_RE.search(title):
            continue
        infos = p.get("imageinfo") or []
        if not infos:
            continue
        ii = infos[0]
        mime = str(ii.get("mime") or "").lower()
        if mime not in ("image/jpeg", "image/png", "image/webp"):
            continue
        w = int(ii.get("width") or 0)
        h = int(ii.get("height") or 0)
        if min(w, h) < 400:
            continue
        ratio = max(w, h) / max(1, min(w, h))
        if ratio > 2.6:
            continue
        ext = ii.get("extmetadata") or {}
        lic_raw = (ext.get("LicenseShortName") or {}).get("value") or ""
        lic = normalize_license(lic_raw)
        if not lic:
            continue
        desc = strip_html((ext.get("ImageDescription") or {}).get("value") or "")
        if BANNED_TITLE_RE.search(desc[:220]):
            continue
        artist = strip_html((ext.get("Artist") or {}).get("value") or "Wikimedia contributor")
        dl_url = str(ii.get("thumburl") or ii.get("url") or "").strip()
        orig_url = str(ii.get("url") or dl_url).strip()
        if not dl_url:
            continue
        out.append({
            "provider": "wikimedia",
            "subSource": "wikimedia",
            "priority": 2,
            "title": title[:120],
            "creator": artist[:80] or "Wikimedia contributor",
            "license": lic,
            "originalUrl": orig_url,
            "downloadUrl": dl_url,
            "landingUrl": str(ii.get("descriptionurl") or orig_url),
            "query": query,
            "apiWidth": w,
            "apiHeight": h,
        })
    return out


def fetch_and_validate_image(session: requests.Session, cand: dict[str, Any]) -> tuple[Image.Image, dict[str, Any]] | None:
    try:
        r = session.get(cand["downloadUrl"], timeout=16, stream=False)
        if r.status_code != 200 or len(r.content) < 6000:
            return None
        ctype = (r.headers.get("Content-Type") or "").lower()
        if "html" in ctype or "xml" in ctype or "svg" in ctype:
            return None
        with Image.open(io.BytesIO(r.content)) as raw_im:
            raw_im.load()
            w, h = raw_im.size
            if min(w, h) < 320:
                return None
            ratio = max(w, h) / max(1, min(w, h))
            if ratio > 2.8:
                return None
            if raw_im.mode in ("RGBA", "LA") or "transparency" in raw_im.info:
                rgba = raw_im.convert("RGBA")
                alpha = np.asarray(rgba.getchannel("A"), dtype=np.uint8)
                if float((alpha < 200).mean()) > 0.15:
                    return None
                bg = Image.new("RGB", rgba.size, (246, 239, 226))
                bg.paste(rgba, mask=rgba.getchannel("A"))
                rgb = bg
            else:
                rgb = raw_im.convert("RGB")

            if looks_like_collage_or_letterbox(rgb):
                return None

            small = np.asarray(rgb.resize((96, 96), Image.Resampling.BILINEAR), dtype=np.float32)
            if float(small.std()) < 18.0:
                return None
            near_white = float(((small[:, :, 0] > 238) & (small[:, :, 1] > 238) & (small[:, :, 2] > 238)).mean())
            if near_white > 0.68:
                return None
            near_black = float(((small[:, :, 0] < 12) & (small[:, :, 1] < 12) & (small[:, :, 2] < 12)).mean())
            if near_black > 0.78:
                return None

            dhash = compute_dhash(rgb)
            cropped = ImageOps.fit(rgb, (512, 512), method=Image.Resampling.LANCZOS, centering=(0.5, 0.45))
            meta = {
                **cand,
                "fetchedWidth": w,
                "fetchedHeight": h,
                "dhash": f"{dhash:016x}",
                "_dhashInt": dhash,
            }
            return cropped, meta
    except Exception:
        return None


def harvest_word(
    word_entry: dict[str, Any],
    candidates_dir: Path,
    target_n: int = 5,
    force: bool = False,
    proxy: str = "",
) -> dict[str, Any]:
    wid = word_entry["id"]
    wdir = candidates_dir / wid
    wdir.mkdir(parents=True, exist_ok=True)
    meta_file = wdir / "meta.json"
    if not force and meta_file.is_file():
        existing = json.loads(meta_file.read_text(encoding="utf-8"))
        if len(existing.get("candidates", [])) >= target_n and all(
            (wdir / f"c{k}.webp").is_file() and (wdir / f"c{k}.webp").stat().st_size >= 5000
            for k in range(1, target_n + 1)
        ):
            return existing

    session = requests.Session()
    if proxy:
        session.trust_env = False
        session.proxies = {"http": proxy, "https": proxy}
    session.headers.update({"User-Agent": USER_AGENT})

    queries = list(word_entry.get("queries") or synthesize_queries(word_entry))
    pools: list[list[dict[str, Any]]] = []
    seen_urls: set[str] = set()

    def run_query_list(q_list: list[str]) -> list[dict[str, Any]]:
        local_pools: list[list[dict[str, Any]]] = []
        for q in q_list:
            ov = search_openverse(session, q, page_size=14)
            wm = search_wikimedia(session, q, limit=10)
            merged: list[dict[str, Any]] = []
            for i in range(max(len(ov), len(wm))):
                if i < len(ov):
                    merged.append(ov[i])
                if i < len(wm):
                    merged.append(wm[i])
            deduped = []
            for c in merged:
                u = c["downloadUrl"]
                if u not in seen_urls:
                    seen_urls.add(u)
                    deduped.append(c)
            if deduped:
                local_pools.append(deduped)
        ordered: list[dict[str, Any]] = []
        max_p = max((len(p) for p in local_pools), default=0)
        for rank in range(max_p):
            for p in local_pools:
                if rank < len(p):
                    ordered.append(p[rank])
        return ordered

    ordered_candidates = run_query_list(queries[:4])
    kept: list[dict[str, Any]] = []
    kept_hashes: list[int] = []
    used_creators: dict[str, int] = {}

    def consume(cands: list[dict[str, Any]]) -> None:
        for cand in cands:
            if len(kept) >= target_n:
                break
            creator_key = cand["creator"].lower()[:40]
            if creator_key != "unknown" and used_creators.get(creator_key, 0) >= 2:
                continue
            res = fetch_and_validate_image(session, cand)
            if res is None:
                continue
            img_512, meta = res
            dh = meta.pop("_dhashInt")
            if any(hamming_distance(dh, h) < 10 for h in kept_hashes):
                continue
            slot = len(kept) + 1
            dst = wdir / f"c{slot}.webp"
            img_512.save(dst, "WEBP", quality=85, method=6)
            size_bytes = dst.stat().st_size
            if size_bytes < 5000:
                dst.unlink(missing_ok=True)
                continue
            kept_hashes.append(dh)
            used_creators[creator_key] = used_creators.get(creator_key, 0) + 1
            meta["candidate"] = slot
            meta["localPath"] = dst.resolve().relative_to(ROOT).as_posix()
            meta["bytes"] = size_bytes
            kept.append(meta)

    consume(ordered_candidates)

    # Automatic fallback top-up if < target_n using remaining/broader queries
    if len(kept) < target_n:
        extra_q = queries[4:]
        if not extra_q:
            # Split queries into broader single visual nouns as final fallback
            broad = []
            for q in queries:
                for tok in q.split():
                    if len(tok) >= 4 and tok.lower() not in SCENE_STOP_WORDS and tok not in broad:
                        broad.append(tok)
            extra_q = broad[:4]
        if extra_q:
            consume(run_query_list(extra_q))

    record = {
        "id": wid,
        "bookOrder": word_entry["bookOrder"],
        "word": word_entry["word"],
        "pos": word_entry["pos"],
        "primarySense": word_entry["primarySense"],
        "archetype": word_entry["archetype"],
        "preferredStyle": word_entry["preferredStyle"],
        "count": len(kept),
        "candidates": kept,
    }
    meta_file.write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return record


def render_jury_sheets(
    records: list[dict[str, Any]],
    out_sheets_dir: Path,
    candidates_per_word: int = 5,
    rows_per_sheet: int = 4,
    zero_pad: bool = True,
) -> list[str]:
    """Render crisp 4-word x 5-column (280x280 tile) Blind Jury contact sheets."""
    font_path = Path(r"C:\Windows\Fonts\msyh.ttc")
    f_head = ImageFont.truetype(str(font_path), 19) if font_path.is_file() else ImageFont.load_default()
    f_badge = ImageFont.truetype(str(font_path), 17) if font_path.is_file() else ImageFont.load_default()
    f_foot = ImageFont.truetype(str(font_path), 13) if font_path.is_file() else ImageFont.load_default()

    tile = 280
    gap = 14
    pad_x = 20
    pad_top = 18
    row_header_h = 44
    tile_footer_h = 24
    row_h = row_header_h + tile + tile_footer_h + 14
    cols = candidates_per_word
    width = pad_x * 2 + cols * tile + (cols - 1) * gap

    written: list[str] = []
    out_sheets_dir.mkdir(parents=True, exist_ok=True)

    for s_idx in range(0, len(records), rows_per_sheet):
        chunk = records[s_idx : s_idx + rows_per_sheet]
        sheet_num = s_idx // rows_per_sheet + 1
        height = pad_top * 2 + len(chunk) * row_h
        canvas = Image.new("RGB", (width, height), (247, 244, 238))
        draw = ImageDraw.Draw(canvas)

        for r_idx, rec in enumerate(chunk):
            y0 = pad_top + r_idx * row_h
            arch_label = {
                "concrete_photo": "Concrete/Photo",
                "human_drama": "Human/Drama",
                "abstract_concept": "Abstract/Metaphor",
            }.get(rec["archetype"], rec["archetype"])
            header = (
                f"#{rec['bookOrder']:04d}  {rec['word']} ({rec['pos']})  —  "
                f"{rec['primarySense']}   |   [{arch_label}]"
            )
            draw.text((pad_x, y0 + 2), header, fill=(24, 32, 54), font=f_head)
            draw.line([(pad_x, y0 + 34), (width - pad_x, y0 + 34)], fill=(210, 202, 190), width=1)

            ty = y0 + row_header_h
            cands_by_slot = {c["candidate"]: c for c in rec.get("candidates", [])}
            for c_idx in range(1, cols + 1):
                tx = pad_x + (c_idx - 1) * (tile + gap)
                c = cands_by_slot.get(c_idx)
                if c and (ROOT / c["localPath"]).is_file():
                    with Image.open(ROOT / c["localPath"]) as im:
                        sq = im.convert("RGB").resize((tile, tile), Image.Resampling.LANCZOS)
                        canvas.paste(sq, (tx, ty))
                    src_tag = "WM" if c["provider"] == "wikimedia" else f"OV/{c['subSource'][:8]}"
                    foot = f"{src_tag} · {c['license']}"
                else:
                    draw.rectangle([tx, ty, tx + tile, ty + tile], fill=(228, 222, 212))
                    draw.text((tx + 92, ty + 128), "MISSING", fill=(160, 60, 50), font=f_badge)
                    foot = "missing"
                draw.rounded_rectangle([tx + 8, ty + 8, tx + 44, ty + 35], radius=6, fill=(20, 26, 44))
                draw.text((tx + 15, ty + 10), f"[{c_idx}]", fill=(250, 246, 238), font=f_badge)
                draw.text((tx + 2, ty + tile + 4), foot, fill=(92, 96, 110), font=f_foot)

        fname = f"jury-sheet-{sheet_num:02d}.png" if zero_pad else f"jury-sheet-{sheet_num}.png"
        out_png = out_sheets_dir / fname
        canvas.save(out_png, "PNG", optimize=True)
        written.append(str(out_png))
    return written


def build_roster_from_queue(
    out_dir: Path,
    section: str,
    offset: int,
    limit: int,
    curated_queries: dict[str, list[str]] | None = None,
) -> list[dict[str, Any]]:
    queue = json.loads(QUEUE_PATH.read_text(encoding="utf-8"))
    items = queue.get("items", [])
    if section:
        items = [x for x in items if x.get("section") == section]
    items.sort(key=lambda x: x["bookOrder"])
    sliced = items[offset : offset + limit] if limit > 0 else items[offset:]

    roster: list[dict[str, Any]] = []
    for it in sliced:
        arch, pref = CATEGORY_TO_ARCHETYPE.get(
            it.get("visualCategory", ""),
            ("concrete_photo", "Editorial Photography or Stylized Art"),
        )
        queries = (curated_queries or {}).get(it["id"]) or synthesize_queries(it)
        roster.append({
            "id": it["id"],
            "bookOrder": it["bookOrder"],
            "word": it["word"],
            "pos": it.get("pos", ""),
            "section": it.get("section", ""),
            "primarySense": it.get("primarySense", ""),
            "allSenses": it.get("allSenses") or [],
            "visualCategory": it.get("visualCategory", ""),
            "visualMetaphorZh": it.get("visualMetaphorZh", ""),
            "scenePrompt": it.get("scenePrompt", ""),
            "archetype": arch,
            "preferredStyle": pref,
            "queries": queries,
        })

    out_dir.mkdir(parents=True, exist_ok=True)
    roster_path = out_dir / "roster.json"
    roster_path.write_text(
        json.dumps(
            {
                "schemaVersion": 1,
                "generatedAt": datetime.now(timezone.utc).isoformat(),
                "source": "queue.json",
                "section": section or "all",
                "offset": offset,
                "count": len(roster),
                "archetypeBreakdown": {
                    k: sum(1 for x in roster if x["archetype"] == k)
                    for k in ("concrete_photo", "human_drama", "abstract_concept")
                },
                "items": roster,
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    return roster


def main() -> int:
    parser = argparse.ArgumentParser(description="Multi-source watermark-free open image candidate hunter.")
    parser.add_argument("--roster", default="", help="Custom roster JSON path.")
    parser.add_argument("--from-queue", action="store_true", help="Build sprint roster directly from queue.json.")
    parser.add_argument("--section", default="必考词", help="Section filter when using --from-queue.")
    parser.add_argument("--offset", type=int, default=0, help="0-based start offset when using --from-queue.")
    parser.add_argument("--limit", type=int, default=48, help="Word count when using --from-queue (0 = all).")
    parser.add_argument("--out-dir", default=str(DEFAULT_OUT_DIR), help="Output root directory.")
    parser.add_argument("--candidates", type=int, default=5, help="Target candidates per word (default 5).")
    parser.add_argument("--workers", type=int, default=6, help="Parallel worker threads (per-host API rate-limited).")
    parser.add_argument("--proxy", default="", help="Optional explicit HTTP/HTTPS proxy URL (uses standard certifi CA roots).")
    parser.add_argument("--force", action="store_true", help="Re-download even if cached candidates exist.")
    args = parser.parse_args()

    out_dir = Path(args.out_dir).resolve()
    if args.roster:
        roster = json.loads(Path(args.roster).read_text(encoding="utf-8"))["items"]
    elif args.from_queue:
        roster = build_roster_from_queue(out_dir, args.section, args.offset, args.limit)
    else:
        existing_roster = out_dir / "roster.json"
        if not existing_roster.is_file():
            raise SystemExit("Pass --roster <json> or --from-queue (or ensure <out-dir>/roster.json exists).")
        roster = json.loads(existing_roster.read_text(encoding="utf-8"))["items"]

    candidates_dir = out_dir / "candidates"
    sheets_dir = out_dir / "sheets"
    t0 = time.monotonic()

    results_by_id: dict[str, dict[str, Any]] = {}
    with ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
        futs = {
            pool.submit(harvest_word, entry, candidates_dir, args.candidates, args.force, args.proxy): entry
            for entry in roster
        }
        for fut in as_completed(futs):
            entry = futs[fut]
            rec = fut.result()
            results_by_id[entry["id"]] = rec
            print(
                f"  [{len(results_by_id):2d}/{len(roster)}] #{rec['bookOrder']:04d} {rec['word']:14s} "
                f"({rec['archetype']:16s}) -> {rec['count']}/{args.candidates} candidates",
                flush=True,
            )

    ordered = [results_by_id[e["id"]] for e in roster]
    sheets = render_jury_sheets(ordered, sheets_dir, candidates_per_word=args.candidates, rows_per_sheet=4, zero_pad=True)

    license_counts: dict[str, int] = {}
    provider_counts: dict[str, int] = {}
    total_cands = 0
    total_bytes = 0
    shortfalls = []
    for rec in ordered:
        total_cands += rec["count"]
        if rec["count"] < args.candidates:
            shortfalls.append({"id": rec["id"], "word": rec["word"], "found": rec["count"]})
        for c in rec["candidates"]:
            total_bytes += c.get("bytes", 0)
            lic = c.get("license", "unknown")
            license_counts[lic] = license_counts.get(lic, 0) + 1
            prov = f"{c.get('provider')}:{c.get('subSource')}"
            provider_counts[prov] = provider_counts.get(prov, 0) + 1

    manifest = {
        "schemaVersion": 1,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "outDir": str(out_dir),
        "words": len(ordered),
        "targetCandidates": len(ordered) * args.candidates,
        "harvestedCandidates": total_cands,
        "avgKB": round((total_bytes / max(1, total_cands)) / 1024, 1),
        "elapsedSeconds": round(time.monotonic() - t0, 1),
        "licenseBreakdown": license_counts,
        "providerBreakdown": provider_counts,
        "shortfalls": shortfalls,
        "sheets": sheets,
        "items": ordered,
    }
    manifest_path = out_dir / "candidates-manifest.json"
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in manifest.items() if k != "items"}, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
