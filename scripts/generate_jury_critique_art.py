#!/usr/bin/env python3
"""Multi-style Critique-Driven RTX 4060 SDXL generator reading a sprint's jury/generation-briefs.json.

Reuses the battle-tested 3-stage Win64 FP16 CUDA streaming UNet + Ada bfloat16 VAE engine from
`generate_missing_art_batch.py` (`~5.8s/img`, `5.02 GB` peak VRAM, crash-resumable `.latent.npy`).
Renders N=2 diverse seeds per word using each word's exact Jury consensus `recommendedStyle`
(`photo`, `anime`, `cinematic-illustration`), keeping prompts concise and CLIP-77-safe so the
primary visual metaphor is never truncated.
"""
from __future__ import annotations

import argparse
import gc
import json
import re
import sys
import time
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from generate_missing_art_batch import (  # noqa: E402
    DEFAULT_MODEL,
    STYLE_PRESETS,
    _stream_unet_fp16_win64,
    is_valid_webp,
    resolve_local_snapshot,
    save_512_webp,
)

STYLE_MAP = {
    "photo": "photo",
    "anime": "anime",
    "cinematic-illustration": "cinematic",
    "cinematic": "cinematic",
    "gouache": "gouache",
}

STYLE_BADGES = {
    "photo": ("GEN PHOTO", (26, 82, 132)),
    "anime": ("GEN ANIME", (182, 54, 72)),
    "cinematic": ("GEN CINEMATIC", (170, 98, 22)),
    "gouache": ("WARM GOUACHE", (96, 84, 56)),
}

SEED_OFFSETS = [137, 4099, 9973, 17389]
SEED_NUANCES = ["crisp dramatic light", "vivid cinematic framing", "rich atmospheric depth", "tight focal composition"]


def extract_concise_scene(brief: dict[str, Any]) -> str:
    """Build a crisp <=46-word CLIP-77-safe concrete visual scene from the Jury brief."""
    raw_prompt = str(brief.get("prompt") or "")
    # Strip boilerplate opener through "1:1 square composition:" (avoiding splitting on "1:1")
    scene = re.sub(r"^.*?1:1 square composition:\s*", "", raw_prompt, flags=re.IGNORECASE).strip()
    scene = re.sub(r"\.\s*Strictly zero text.*$", "", scene, flags=re.IGNORECASE).strip()
    # Keep ONLY the first unified clause (before "Visual punch & atmosphere:" or "Primary-sense anchor:")
    # so CLIP-77 never overflows or mixes two conflicting scenes!
    primary_clause = re.split(r"\.\s*(?:Visual punch|Primary-sense anchor)\s*:", scene, flags=re.IGNORECASE)[0].strip()
    # Strip any lingering "Generate <style>:", "Generate a/an", "Create a/an", or "Fix:" prefix
    primary_clause = re.sub(
        r"^(?:Fix(?:\s*\([^)]*\))?:\s*|Generate\s+[^:]{1,48}:\s*|Generate\s+(?:a|an)\s+|Create\s+(?:a|an)\s+)",
        "",
        primary_clause,
        flags=re.IGNORECASE,
    ).strip()
    primary_clause = re.sub(r",?\s*\bzero text\b\.?$", "", primary_clause, flags=re.IGNORECASE).strip()
    words = primary_clause.split()
    if len(words) < 10 and brief.get("fallbackScenePrompt"):
        primary_clause = str(brief["fallbackScenePrompt"]).strip()
        words = primary_clause.split()
    if len(words) > 46:
        primary_clause = " ".join(words[:46]).rstrip(",;:-")
    return primary_clause.rstrip(".")


def compose_critique_prompts(brief: dict[str, Any], seed_idx: int) -> tuple[str, str, str, str]:
    style_key = STYLE_MAP.get(str(brief.get("recommendedStyle") or "cinematic").lower(), "cinematic")
    preset = STYLE_PRESETS[style_key]
    scene = extract_concise_scene(brief)
    nuance = SEED_NUANCES[seed_idx % len(SEED_NUANCES)]
    # Compact anchor + concrete scene + 3-word nuance + compact suffix -> safely <=75 CLIP tokens
    short_anchor = {
        "photo": "editorial National Geographic photograph",
        "anime": "Makoto Shinkai Studio Ghibli anime art",
        "cinematic": "dramatic cinematic editorial illustration",
        "gouache": "warm gouache storybook illustration",
    }[style_key]
    pos_l = f"{short_anchor}, {scene}, {nuance}, no text"
    pos_g = f"{preset['anchor']}, {scene}, {nuance}, {preset['suffix_l']}"
    neg = preset["negative"]
    return pos_l, pos_g, neg, style_key


def run_local_multistyle(
    work_dir: Path,
    briefs: list[dict[str, Any]],
    seeds_per_word: int,
    steps: int,
    guidance: float,
    base_seed: int,
    render_size: int,
    force: bool = False,
) -> list[dict[str, Any]]:
    import torch
    from diffusers import AutoencoderKL, DPMSolverSinglestepScheduler, StableDiffusionXLPipeline

    gen_dir = work_dir / "critique-gen"
    gen_dir.mkdir(parents=True, exist_ok=True)

    jobs: list[dict[str, Any]] = []
    for b in briefs:
        for s_idx in range(1, seeds_per_word + 1):
            dst = gen_dir / b["id"] / f"g{s_idx}.webp"
            if force or not is_valid_webp(dst):
                jobs.append({"brief": b, "seedIdx": s_idx, "dst": dst})

    if not jobs:
        return []

    def latent_path(job: dict[str, Any]) -> Path:
        return Path(job["dst"]).with_suffix(".latent.npy")

    if force:
        for j in jobs:
            latent_path(j).unlink(missing_ok=True)

    denoise_jobs = [j for j in jobs if not latent_path(j).is_file()]
    if len(jobs) != len(denoise_jobs):
        print(f"[Resume] Found {len(jobs) - len(denoise_jobs)} checkpointed latents; denoising {len(denoise_jobs)} remaining.", flush=True)

    device = "cuda" if torch.cuda.is_available() else "cpu"
    if device == "cuda":
        _w = torch.ones((4, 4), device="cuda", dtype=torch.float16)
        _ = _w @ _w
        del _w
        torch.cuda.synchronize()
        torch.cuda.reset_peak_memory_stats()

    local_dir = resolve_local_snapshot(DEFAULT_MODEL)
    do_cfg = guidance > 1.0
    denoise_meta: dict[str, tuple[int, float, str]] = {}

    if denoise_jobs:
        # Stage 1: Dual CLIP encode
        t_s1 = time.monotonic()
        enc_pipe = StableDiffusionXLPipeline.from_pretrained(
            str(local_dir),
            unet=None,
            vae=None,
            dtype=torch.float16 if device == "cuda" else torch.float32,
            variant="fp16" if device == "cuda" else None,
            use_safetensors=True,
            local_files_only=True,
        )
        if device == "cuda":
            enc_pipe.text_encoder.to("cuda")
            enc_pipe.text_encoder_2.to("cuda")

        encoded: list[dict[str, Any]] = []
        with torch.no_grad():
            for job in denoise_jobs:
                pos_l, pos_g, neg_p, style_key = compose_critique_prompts(job["brief"], job["seedIdx"] - 1)
                pe, npe, ppe, nppe = enc_pipe.encode_prompt(
                    prompt=pos_l,
                    prompt_2=pos_g,
                    device=torch.device(device),
                    num_images_per_prompt=1,
                    do_classifier_free_guidance=do_cfg,
                    negative_prompt=neg_p if do_cfg else None,
                    negative_prompt_2=neg_p if do_cfg else None,
                )
                emb = torch.cat([npe, pe], dim=0).cpu() if do_cfg else pe.cpu()
                pooled = torch.cat([nppe, ppe], dim=0).cpu() if do_cfg else ppe.cpu()
                encoded.append({"emb": emb, "pooled": pooled, "styleKey": style_key})
        del enc_pipe
        if device == "cuda":
            torch.cuda.empty_cache()
        gc.collect()
        print(f"[Stage 1/3] Encoded {len(encoded)} multi-style prompts in {time.monotonic() - t_s1:.1f}s", flush=True)

        # Stage 2: Win64 FP16 CUDA streaming UNet + sequential batch=1 CFG
        t_s2 = time.monotonic()
        unet = _stream_unet_fp16_win64(local_dir / "unet", torch, target_device=device)
        unet.eval()
        scheduler = DPMSolverSinglestepScheduler.from_pretrained(
            str(local_dir / "scheduler"), use_karras_sigmas=True, lower_order_final=True
        )
        unet_vram = round(torch.cuda.memory_allocated() / (1024**3), 2) if device == "cuda" else 0.0
        print(f"[Stage 2/3] UNet resident on {device} ({unet_vram} GB VRAM) in {time.monotonic() - t_s2:.1f}s; denoising {len(denoise_jobs)} latents...", flush=True)

        time_ids_1 = torch.tensor(
            [[render_size, render_size, 0, 0, render_size, render_size]],
            dtype=torch.float16 if device == "cuda" else torch.float32,
            device=device,
        )
        lh = render_size // 8
        lw = render_size // 8
        with torch.no_grad():
            for idx, (job, enc) in enumerate(zip(denoise_jobs, encoded)):
                b = job["brief"]
                s_idx = job["seedIdx"]
                item_seed = base_seed + int(b["bookOrder"]) * 37 + SEED_OFFSETS[(s_idx - 1) % len(SEED_OFFSETS)]
                gen = torch.Generator(device="cpu").manual_seed(item_seed)
                t0 = time.monotonic()
                scheduler.set_timesteps(steps, device=device)
                latents = torch.randn((1, 4, lh, lw), generator=gen, dtype=torch.float16 if device == "cuda" else torch.float32).to(device)
                latents = latents * scheduler.init_noise_sigma
                emb = enc["emb"].to(device)
                pooled = enc["pooled"].to(device)
                for t in scheduler.timesteps:
                    scaled = scheduler.scale_model_input(latents, t)
                    if do_cfg:
                        uncond = unet(scaled, t, encoder_hidden_states=emb[0:1], added_cond_kwargs={"text_embeds": pooled[0:1], "time_ids": time_ids_1}, return_dict=False)[0]
                        cond = unet(scaled, t, encoder_hidden_states=emb[1:2], added_cond_kwargs={"text_embeds": pooled[1:2], "time_ids": time_ids_1}, return_dict=False)[0]
                        noise_pred = uncond + guidance * (cond - uncond)
                    else:
                        noise_pred = unet(scaled, t, encoder_hidden_states=emb, added_cond_kwargs={"text_embeds": pooled, "time_ids": time_ids_1}, return_dict=False)[0]
                    latents = scheduler.step(noise_pred, t, latents, return_dict=False)[0]
                elapsed = round(time.monotonic() - t0, 2)
                lp = latent_path(job)
                lp.parent.mkdir(parents=True, exist_ok=True)
                tmp_lp = lp.with_suffix(".tmp.npy")
                np.save(tmp_lp, latents.cpu().numpy())
                tmp_lp.replace(lp)
                denoise_meta[str(job["dst"])] = (item_seed, elapsed, enc["styleKey"])
                peak_gb = round(torch.cuda.max_memory_allocated() / (1024**3), 2) if device == "cuda" else 0.0
                print(f"  [Denoise {idx + 1}/{len(denoise_jobs)}] #{b['bookOrder']:04d} {b['word']} ({enc['styleKey']}) g{s_idx} in {elapsed}s (peak VRAM {peak_gb} GB)", flush=True)
                del emb, pooled, latents
        del unet, encoded
        if device == "cuda":
            torch.cuda.empty_cache()
        gc.collect()

    # Stage 3: Ada BF16 untiled VAE decode (~0.62s/img, MAE=0.53/255 vs FP32)
    t_s3 = time.monotonic()
    use_bf16 = device == "cuda" and torch.cuda.is_bf16_supported()
    vae_dtype = torch.bfloat16 if use_bf16 else torch.float32
    vae = AutoencoderKL.from_pretrained(
        str(local_dir), subfolder="vae", dtype=vae_dtype, variant="fp16", use_safetensors=True, local_files_only=True
    ).eval()
    if device == "cuda":
        vae.to("cuda")
    if hasattr(vae, "enable_slicing"):
        vae.enable_slicing()
    if not use_bf16 and hasattr(vae, "enable_tiling"):
        vae.enable_tiling()

    done: list[dict[str, Any]] = []
    peak_gb = round(torch.cuda.max_memory_allocated() / (1024**3), 2) if device == "cuda" else 0.0
    with torch.no_grad():
        for job in jobs:
            lp = latent_path(job)
            if not lp.is_file():
                continue
            t_dec = time.monotonic()
            lat = torch.from_numpy(np.load(lp)).to(device=device, dtype=vae_dtype) / vae.config.scaling_factor
            decoded = vae.decode(lat, return_dict=False)[0].float()
            decoded = (decoded / 2.0 + 0.5).clamp(0.0, 1.0)
            arr = (decoded[0].permute(1, 2, 0).cpu().numpy() * 255.0).round().astype(np.uint8)
            dst = Path(job["dst"])
            size_b = save_512_webp(Image.fromarray(arr), dst)
            lp.unlink(missing_ok=True)
            b = job["brief"]
            s_idx = job["seedIdx"]
            s_seed, d_sec, s_key = denoise_meta.get(str(dst), (0, 0.0, STYLE_MAP.get(str(b.get("recommendedStyle")), "cinematic")))
            done.append({
                "id": b["id"],
                "bookOrder": b["bookOrder"],
                "word": b["word"],
                "style": s_key,
                "seedIdx": s_idx,
                "seed": s_seed,
                "webpPath": str(dst),
                "bytes": size_b,
                "seconds": round(d_sec + (time.monotonic() - t_dec), 2),
                "peakVramGB": peak_gb,
            })
            del lat, decoded, arr
    del vae
    if device == "cuda":
        torch.cuda.empty_cache()
    gc.collect()
    print(f"[Stage 3/3] Decoded & saved {len(done)} 512x512 WebPs ({'bf16' if use_bf16 else 'fp32'}) in {time.monotonic() - t_s3:.1f}s (peak VRAM {peak_gb} GB)", flush=True)
    return done


def render_qa_sheets(
    work_dir: Path,
    briefs: list[dict[str, Any]],
    seeds_per_word: int,
    sheet_prefix: str = "critique-gen-sheet",
    rows_per_sheet: int = 7,
) -> list[str]:
    """Render 2-column paired QA sheets (each row = 1 word x [1] [2] 280px tiles + primary sense + style badge)."""
    font_path = Path(r"C:\Windows\Fonts\msyh.ttc")
    f_h = ImageFont.truetype(str(font_path), 17) if font_path.is_file() else ImageFont.load_default()
    f_b = ImageFont.truetype(str(font_path), 15) if font_path.is_file() else ImageFont.load_default()

    gen_dir = work_dir / "critique-gen"
    sheets_dir = work_dir / "sheets"
    sheets_dir.mkdir(parents=True, exist_ok=True)

    # Render in 2-word-per-row compact grid when seeds_per_word == 2 (each cell = 1 word with [1][2] side by side!)
    tile = 256
    gap_pair = 8
    gap_col = 28
    pad = 18
    head_h = 34
    pair_w = seeds_per_word * tile + (seeds_per_word - 1) * gap_pair
    cols_words = 2 if seeds_per_word == 2 else 1
    words_per_sheet = rows_per_sheet * cols_words
    row_h = head_h + tile + 16
    width = pad * 2 + cols_words * pair_w + (cols_words - 1) * gap_col

    written: list[str] = []
    for s_idx in range(0, len(briefs), words_per_sheet):
        chunk = briefs[s_idx : s_idx + words_per_sheet]
        n_rows = (len(chunk) + cols_words - 1) // cols_words
        height = pad * 2 + n_rows * row_h
        canvas = Image.new("RGB", (width, height), (247, 244, 238))
        draw = ImageDraw.Draw(canvas)

        for idx, b in enumerate(chunk):
            r, c = divmod(idx, cols_words)
            x0 = pad + c * (pair_w + gap_col)
            y0 = pad + r * row_h
            s_key = STYLE_MAP.get(str(b.get("recommendedStyle") or "cinematic").lower(), "cinematic")
            badge_txt, badge_col = STYLE_BADGES[s_key]
            draw.rounded_rectangle([x0, y0 + 2, x0 + 110, y0 + 24], radius=4, fill=badge_col)
            draw.text((x0 + 6, y0 + 4), badge_txt, fill=(252, 250, 246), font=f_b)
            sense = b["primarySense"][:18]
            draw.text((x0 + 118, y0 + 2), f"#{b['bookOrder']:04d} {b['word']} — {sense}", fill=(24, 32, 54), font=f_h)

            ty = y0 + head_h
            for k in range(1, seeds_per_word + 1):
                tx = x0 + (k - 1) * (tile + gap_pair)
                wp = gen_dir / b["id"] / f"g{k}.webp"
                if wp.is_file():
                    with Image.open(wp) as im:
                        canvas.paste(im.convert("RGB").resize((tile, tile), Image.Resampling.LANCZOS), (tx, ty))
                else:
                    draw.rectangle([tx, ty, tx + tile, ty + tile], fill=(226, 220, 210))
                draw.rounded_rectangle([tx + 8, ty + 8, tx + 40, ty + 32], radius=5, fill=(20, 26, 44))
                draw.text((tx + 14, ty + 9), f"[{k}]", fill=(250, 246, 238), font=f_b)

        sheet_num = s_idx // words_per_sheet + 1
        out_png = sheets_dir / f"{sheet_prefix}-{sheet_num:02d}.png"
        canvas.save(out_png, "PNG", optimize=True)
        written.append(str(out_png))
    return written


def main() -> int:
    parser = argparse.ArgumentParser(description="Multi-style Critique-Driven RTX 4060 generator.")
    parser.add_argument("--work-dir", required=True, help="Sprint work dir containing jury/generation-briefs.json.")
    parser.add_argument("--seeds", type=int, default=2, help="Seeds per word (default 2).")
    parser.add_argument("--steps", type=int, default=8, help="DreamShaper-XL-v2-Turbo steps.")
    parser.add_argument("--guidance", type=float, default=2.4, help="CFG guidance scale.")
    parser.add_argument("--render-size", type=int, default=1024, help="Native SDXL render size.")
    parser.add_argument("--base-seed", type=int, default=20261202, help="Deterministic base seed.")
    parser.add_argument("--ids", default="", help="Optional comma-separated word IDs (e.g. for 6-word calibration).")
    parser.add_argument("--calibration", action="store_true", help="Pick balanced 6-word calibration set (2 photo + 2 anime + 2 cinematic).")
    parser.add_argument("--sheet-prefix", default="critique-gen-sheet", help="QA contact sheet prefix.")
    parser.add_argument("--force", action="store_true", help="Force re-render.")
    args = parser.parse_args()

    work_dir = Path(args.work_dir).resolve()
    briefs_data = json.loads((work_dir / "jury/generation-briefs.json").read_text(encoding="utf-8"))
    briefs: list[dict[str, Any]] = briefs_data["generateBriefs"]

    if args.ids:
        wanted = {x.strip() for x in args.ids.split(",") if x.strip()}
        briefs = [b for b in briefs if b["id"] in wanted or b["word"] in wanted]
    elif args.calibration:
        picked: list[dict[str, Any]] = []
        for target_style in ("photo", "anime", "cinematic-illustration"):
            matches = [b for b in briefs if b["recommendedStyle"] == target_style][:2]
            picked.extend(matches)
        briefs = picked

    t0 = time.monotonic()
    done = run_local_multistyle(
        work_dir,
        briefs,
        seeds_per_word=args.seeds,
        steps=args.steps,
        guidance=args.guidance,
        base_seed=args.base_seed,
        render_size=args.render_size,
        force=args.force,
    )
    prefix = "calib-6x2" if args.calibration else args.sheet_prefix
    sheets = render_qa_sheets(work_dir, briefs, args.seeds, sheet_prefix=prefix, rows_per_sheet=3 if args.calibration else 7)
    summary = {
        "workDir": str(work_dir),
        "wordsSelected": len(briefs),
        "generatedNow": len(done),
        "totalSeconds": round(time.monotonic() - t0, 1),
        "avgSecondsPerImage": round(sum(x["seconds"] for x in done) / max(1, len(done)), 2) if done else 0.0,
        "peakVramGB": max((x["peakVramGB"] for x in done), default=0.0),
        "sheetsWritten": sheets,
    }
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
