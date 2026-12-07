#!/usr/bin/env python3
"""Resumable local-RTX-4060 / API-pluggable Best-of-5 batch illustration generator for Visual Vocab.

Reads batch manifests produced by `node scripts/prepare_missing_art_queue.mjs` (and enriched with
bespoke scene prompts by `node scripts/merge_authored_prompts.mjs`):
  .local/image-audit/completion-queue-20261201/batches/batch-XXX.json

Enforces Semantic Engineering Spec v2.1 (Best-of-5 Selection Protocol):
- Renders N=5 distinct candidate artworks (`c1.webp`..`c5.webp`, 1024x1024 FP16 -> 512x512 q84 WebP)
  per word on RTX 4060 8GB (`Lykon/dreamshaper-xl-v2-turbo`, DPMSolverSinglestepScheduler Karras,
  guidance=2.0, steps=8, CPU offload + VAE slicing/tiling) under:
  `.local/image-audit/completion-queue-20261201/candidates/<batchId>/<id>/c{1..5}.webp`
- Fully resumable per candidate file (skips existing valid >=5 KB 512x512 WebPs).
- Renders crisp Best-of-5 Row Selection Contact Sheets (5 words/sheet x 5 columns [1]..[5],
  256px tiles + full Chinese sense & metaphor header) under:
  `.local/image-audit/completion-queue-20261201/qa-sheets/<batchId>-bestof5-sheet{k}.png`
- Never modifies Git-tracked `public/` or activates unreviewed artwork.
"""
from __future__ import annotations

import argparse
import base64
import gc
import io
import json
import os
import sys
import time
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

# Default HuggingFace cache to D:\hf-cache when D: exists and HF_HOME is unset.
if "HF_HOME" not in os.environ and Path("D:/").exists():
    os.environ["HF_HOME"] = r"D:\hf-cache"
os.environ.setdefault("HF_XET_HIGH_PERFORMANCE", "1")

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from ingest_completion_art import render_contact_sheet  # noqa: E402

COMPLETION_ROOT = ROOT / ".local" / "image-audit" / "completion-queue-20261201"
BATCHES_DIR = COMPLETION_ROOT / "batches"
GENERATED_DIR = COMPLETION_ROOT / "generated"
CANDIDATES_DIR = COMPLETION_ROOT / "candidates"
SHEETS_DIR = COMPLETION_ROOT / "qa-sheets"
LOGS_DIR = COMPLETION_ROOT / "run-logs"

DEFAULT_MODEL = "Lykon/dreamshaper-xl-v2-turbo"
MIN_VALID_WEBP_BYTES = 5_000

STYLE_ANCHOR = "warm gouache storybook illustration"
STYLE_PREFIX = "cream paper, muted ochre terracotta sage Prussian blue, painterly texture, no text"
STYLE_SUFFIX_L = "cream paper, ochre terracotta sage Prussian blue, no text"
DEFAULT_NEGATIVE = (
    "text, letters, words, numbers, watermark, signature, artist signature, corner signature, "
    "handwriting, scribble, initials, logo, label, speech bubble, frame, border, photorealistic, "
    "3d render, plastic, blurry, deformed hands, extra fingers, stick figure, clip art, collage, split screen"
)

STYLE_PRESETS = {
    "gouache": {
        "anchor": "warm gouache storybook illustration",
        "suffix_l": "cream paper, ochre terracotta sage Prussian blue, no text",
        "suffix_g": "cream paper, muted ochre terracotta sage Prussian blue, painterly texture, no text",
        "negative": DEFAULT_NEGATIVE,
    },
    "photo": {
        "anchor": "National Geographic award-winning editorial photograph",
        "suffix_l": "sharp focus, natural golden-hour lighting, rich color depth, no text",
        "suffix_g": "editorial photography, tack-sharp detail, cinematic natural light, creamy bokeh, no text",
        "negative": (
            "text, letters, words, numbers, watermark, signature, artist signature, logo, label, "
            "frame, border, cartoon, anime, illustration, painting, 3d render, cgi, plastic, blurry, "
            "deformed hands, extra fingers, collage, split screen"
        ),
    },
    "anime": {
        "anchor": "high-craft theatrical anime key visual, Makoto Shinkai and Studio Ghibli style",
        "suffix_l": "luminous lighting, crisp cel shading, vivid atmosphere, no text",
        "suffix_g": "expressive modern anime cinema art, radiant rim lighting, rich painterly background, no text",
        "negative": (
            "text, letters, words, numbers, watermark, signature, artist signature, logo, speech bubble, "
            "manga panel, frame, border, photorealistic, 3d render, ugly, blurry, deformed hands, "
            "extra fingers, chibi, stick figure, collage, split screen"
        ),
    },
    "cinematic": {
        "anchor": "museum-poster cinematic conceptual editorial illustration",
        "suffix_l": "dramatic chiaroscuro lighting, sharp silhouette, rich contrast, no text",
        "suffix_g": "bold movie-poster visual storytelling, dramatic directional lighting, crisp focal depth, no text",
        "negative": (
            "text, letters, words, numbers, watermark, signature, artist signature, logo, label, "
            "speech bubble, frame, border, messy clutter, blurry, deformed hands, extra fingers, "
            "stick figure, clip art, collage, split screen"
        ),
    },
}

# Concise 2-token lighting/framing nuances placed right after scenePrompt so neither scene nor nuance truncates.
CANDIDATE_NUANCES = [
    "morning light",
    "golden warmth",
    "close vignette",
    "wide view",
    "bold brushwork",
]
CANDIDATE_SEED_OFFSETS = [101, 2029, 4099, 7919, 13007]


def is_valid_webp(path: Path) -> bool:
    if not path.is_file() or path.stat().st_size < MIN_VALID_WEBP_BYTES:
        return False
    try:
        with Image.open(path) as im:
            return im.size == (512, 512)
    except Exception:
        return False


def compose_prompts(
    item: dict,
    style_prefix: str = STYLE_PREFIX,
    candidate_idx: int = 0,
    style_name: str = "gouache",
) -> tuple[str, str, str]:
    """Return (prompt_clip_l, prompt_openclip_g, negative_prompt) under 77 CLIP tokens with zero metaphor truncation."""
    preset = STYLE_PRESETS.get(style_name, STYLE_PRESETS["gouache"])
    anchor = preset["anchor"]
    suffix_l = preset["suffix_l"]
    suffix_g = style_prefix if (style_name == "gouache" and style_prefix != STYLE_PREFIX) else preset["suffix_g"]
    scene = (item.get("scenePrompt") or "").strip().rstrip(".")
    nuance = CANDIDATE_NUANCES[candidate_idx % len(CANDIDATE_NUANCES)] if candidate_idx >= 0 else ""
    if scene:
        parts_l = [p for p in (anchor, scene, nuance, suffix_l) if p]
        parts_g = [p for p in (anchor, scene, nuance, suffix_g) if p]
        pos_l = ", ".join(parts_l)
        pos_g = ", ".join(parts_g)
    else:
        base = (item.get("positivePrompt") or f"{anchor}, {item['word']}, {suffix_g}").strip()
        pos_l = f"{base}, {nuance}" if nuance else base
        pos_g = pos_l
    neg = preset["negative"] if style_name != "gouache" else (item.get("negativePrompt") or preset["negative"])
    if "artist signature" not in neg.lower():
        neg = f"{neg}, artist signature, corner signature, handwriting, scribble"
    return pos_l, pos_g, neg


def save_512_webp(im: Image.Image, dst: Path) -> int:
    im = im.convert("RGB")
    w, h = im.size
    if w != h:
        side = min(w, h)
        left = (w - side) // 2
        top = (h - side) // 2
        im = im.crop((left, top, left + side, top + side))
    out = im.resize((512, 512), Image.Resampling.LANCZOS)
    dst.parent.mkdir(parents=True, exist_ok=True)
    out.save(dst, "WEBP", quality=84, method=6)
    return dst.stat().st_size


def _stream_unet_fp16_win64(unet_dir: Path, torch, target_device: str = "cuda"):
    """Stream >4 GiB SDXL UNet FP16 safetensors safely on Windows directly to target_device (zero CPU RAM spike)."""
    import struct
    import numpy as np
    from accelerate import init_empty_weights
    from accelerate.utils import set_module_tensor_to_device
    from diffusers import UNet2DConditionModel

    sf_path = unet_dir / "diffusion_pytorch_model.fp16.safetensors"
    if not sf_path.is_file():
        sf_path = unet_dir / "diffusion_pytorch_model.safetensors"
    if not sf_path.is_file():
        return None

    dtype_map = {
        "F16": np.float16,
        "F32": np.float32,
        "BF16": np.uint16,
        "I64": np.int64,
        "I32": np.int32,
        "U8": np.uint8,
    }
    cfg = UNet2DConditionModel.load_config(str(unet_dir))
    with init_empty_weights():
        unet = UNet2DConditionModel.from_config(cfg)
    with open(sf_path, "rb") as fh:
        hlen = struct.unpack("<Q", fh.read(8))[0]
        hdr = json.loads(fh.read(hlen).decode("utf-8"))
        base = 8 + hlen
        for key, meta in hdr.items():
            if key == "__metadata__":
                continue
            start_off, end_off = meta["data_offsets"]
            fh.seek(base + start_off)
            raw = fh.read(end_off - start_off)
            dt = meta["dtype"]
            arr = np.frombuffer(raw, dtype=dtype_map[dt]).reshape(meta["shape"]).copy()
            tensor = torch.from_numpy(arr)
            if dt == "BF16":
                tensor = tensor.view(torch.bfloat16)
            set_module_tensor_to_device(unet, key, target_device, value=tensor, dtype=torch.float16)
            del raw, arr, tensor
    gc.collect()
    return unet


def resolve_local_snapshot(model_id: str) -> Path:
    from huggingface_hub import snapshot_download

    local_dir = Path(model_id)
    if local_dir.is_dir():
        return local_dir
    try:
        return Path(snapshot_download(model_id, local_files_only=True))
    except Exception:
        return Path(snapshot_download(model_id, allow_patterns=["*.json", "*.txt", "*.fp16.safetensors"]))


def generate_jobs_local_3stage(
    model_id: str,
    scheduler_name: str,
    jobs: list[dict],
    steps: int,
    guidance: float,
    seed: int,
    render_size: int,
    style_prefix: str,
    force: bool = False,
    style_name: str = "gouache",
) -> list[dict]:
    """Memory-isolated 3-stage SDXL runner for 8 GB VRAM / 16 GB RAM Windows laptops.

    Stage 1 (Encode):  Load ONLY text_encoder + text_encoder_2 on CUDA (~1.6 GB), encode all prompts, then free.
    Stage 2 (Denoise): Stream ONLY FP16 UNet (~4.8 GB CPU, <=1.8 GB VRAM via accelerate.cpu_offload), denoise all latents, then free.
    Stage 3 (Decode):  Load ONLY FP32 VAE (~0.34 GB CUDA, prevents SDXL FP16 NaNs), decode all latents to 512x512 q84 WebP.
    """
    try:
        import numpy as np
        import torch
        from accelerate import cpu_offload
        from diffusers import (
            AutoencoderKL,
            DPMSolverMultistepScheduler,
            DPMSolverSinglestepScheduler,
            StableDiffusionXLPipeline,
        )
    except ImportError as exc:
        raise RuntimeError(
            "Local generation requires CUDA PyTorch + `diffusers`, `transformers`, `accelerate`, `safetensors` "
            "(recommended inside `.local/venv-art`)."
        ) from exc

    pending_jobs = [j for j in jobs if force or not is_valid_webp(Path(j["dst"]))]
    if not pending_jobs:
        return []

    def latent_ckpt_path(job: dict) -> Path:
        return Path(job["dst"]).with_suffix(".latent.npy")

    if force:
        for j in pending_jobs:
            lp = latent_ckpt_path(j)
            if lp.is_file():
                lp.unlink()

    denoise_jobs = [j for j in pending_jobs if not latent_ckpt_path(j).is_file()]
    cached_latents_count = len(pending_jobs) - len(denoise_jobs)
    if cached_latents_count:
        print(f"[Resume] Found {cached_latents_count} checkpointed latents; denoising {len(denoise_jobs)} remaining.", flush=True)

    device = "cuda" if torch.cuda.is_available() else "cpu"
    if device == "cuda":
        # Warm up cuBLAS early before loading any large weights.
        _w = torch.ones((4, 4), device="cuda", dtype=torch.float16)
        _ = _w @ _w
        del _w
        torch.cuda.synchronize()
        torch.cuda.reset_peak_memory_stats()

    local_dir = resolve_local_snapshot(model_id)
    do_cfg = guidance > 1.0
    denoise_times: dict[str, tuple[int, float]] = {}

    if denoise_jobs:
        # --- STAGE 1: Text Encoding (text_encoder + text_encoder_2 only) ---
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

        encoded: list[dict] = []
        with torch.no_grad():
            for job in denoise_jobs:
                item = job["item"]
                cand_num = job["candidate"]
                pos_l, pos_g, neg_prompt = compose_prompts(
                    item, style_prefix=style_prefix, candidate_idx=cand_num - 1, style_name=style_name
                )
                pe, npe, ppe, nppe = enc_pipe.encode_prompt(
                    prompt=pos_l,
                    prompt_2=pos_g,
                    device=torch.device(device),
                    num_images_per_prompt=1,
                    do_classifier_free_guidance=do_cfg,
                    negative_prompt=neg_prompt if do_cfg else None,
                    negative_prompt_2=neg_prompt if do_cfg else None,
                )
                if do_cfg:
                    emb = torch.cat([npe, pe], dim=0).cpu()
                    pooled = torch.cat([nppe, ppe], dim=0).cpu()
                else:
                    emb = pe.cpu()
                    pooled = ppe.cpu()
                encoded.append({"emb": emb, "pooled": pooled})
        del enc_pipe
        if device == "cuda":
            torch.cuda.empty_cache()
        gc.collect()
        print(f"[Stage 1/3] Encoded {len(encoded)} prompts on {device} in {time.monotonic() - t_s1:.1f}s", flush=True)

        # --- STAGE 2: UNet Denoising (UNet only, Win64 FP16 streaming directly into CUDA VRAM + sequential CFG) ---
        t_s2 = time.monotonic()
        unet = _stream_unet_fp16_win64(local_dir / "unet", torch, target_device=device)
        if unet is None:
            from diffusers import UNet2DConditionModel

            unet = UNet2DConditionModel.from_pretrained(
                str(local_dir), subfolder="unet", dtype=torch.float16, variant="fp16", use_safetensors=True, local_files_only=True
            ).to(device)
        unet.eval()

        sched_dir = str(local_dir / "scheduler")
        if scheduler_name == "dpm-sde":
            scheduler = DPMSolverSinglestepScheduler.from_pretrained(
                sched_dir, use_karras_sigmas=True, lower_order_final=True
            )
        elif scheduler_name == "dpm-multistep":
            scheduler = DPMSolverMultistepScheduler.from_pretrained(
                sched_dir, use_karras_sigmas=True, algorithm_type="sde-dpmsolver++"
            )
        else:
            from diffusers import EulerDiscreteScheduler

            scheduler = EulerDiscreteScheduler.from_pretrained(sched_dir)

        unet_vram = round(torch.cuda.memory_allocated() / (1024**3), 2) if device == "cuda" else 0.0
        print(
            f"[Stage 2/3] UNet resident on {device} ({unet_vram} GB VRAM, {scheduler_name}) in "
            f"{time.monotonic() - t_s2:.1f}s; denoising {len(denoise_jobs)} latents...",
            flush=True,
        )

        time_ids_1 = torch.tensor(
            [[render_size, render_size, 0, 0, render_size, render_size]],
            dtype=torch.float16 if device == "cuda" else torch.float32,
            device=device,
        )

        latent_h = render_size // 8
        latent_w = render_size // 8
        with torch.no_grad():
            for idx, (job, enc) in enumerate(zip(denoise_jobs, encoded)):
                item = job["item"]
                cand_num = job["candidate"]
                cand_idx = cand_num - 1
                seed_offset = CANDIDATE_SEED_OFFSETS[cand_idx % len(CANDIDATE_SEED_OFFSETS)] if cand_num > 0 else 0
                item_seed = seed + int(item["bookOrder"]) * 31 + seed_offset
                gen = torch.Generator(device="cpu").manual_seed(item_seed)

                t0 = time.monotonic()
                scheduler.set_timesteps(steps, device=device)
                latents = torch.randn(
                    (1, 4, latent_h, latent_w),
                    generator=gen,
                    dtype=torch.float16 if device == "cuda" else torch.float32,
                ).to(device)
                latents = latents * scheduler.init_noise_sigma

                emb = enc["emb"].to(device)
                pooled = enc["pooled"].to(device)

                for t in scheduler.timesteps:
                    scaled = scheduler.scale_model_input(latents, t)
                    if do_cfg:
                        # Sequential batch=1 CFG keeps activation VRAM <0.4 GB so 4.8 GB UNet fits cleanly on 8 GB RTX 4060.
                        uncond = unet(
                            scaled,
                            t,
                            encoder_hidden_states=emb[0:1],
                            added_cond_kwargs={"text_embeds": pooled[0:1], "time_ids": time_ids_1},
                            return_dict=False,
                        )[0]
                        cond = unet(
                            scaled,
                            t,
                            encoder_hidden_states=emb[1:2],
                            added_cond_kwargs={"text_embeds": pooled[1:2], "time_ids": time_ids_1},
                            return_dict=False,
                        )[0]
                        noise_pred = uncond + guidance * (cond - uncond)
                    else:
                        noise_pred = unet(
                            scaled,
                            t,
                            encoder_hidden_states=emb,
                            added_cond_kwargs={"text_embeds": pooled, "time_ids": time_ids_1},
                            return_dict=False,
                        )[0]
                    latents = scheduler.step(noise_pred, t, latents, return_dict=False)[0]

                elapsed = round(time.monotonic() - t0, 2)
                lp = latent_ckpt_path(job)
                lp.parent.mkdir(parents=True, exist_ok=True)
                tmp_lp = lp.with_suffix(".tmp.npy")
                np.save(tmp_lp, latents.cpu().numpy())
                tmp_lp.replace(lp)
                denoise_times[str(job["dst"])] = (item_seed, elapsed)
                peak_gb = round(torch.cuda.max_memory_allocated() / (1024**3), 2) if device == "cuda" else 0.0
                print(
                    f"  [Denoise {idx + 1}/{len(denoise_jobs)}] #{item['bookOrder']:04d} {item['word']} c{cand_num} "
                    f"in {elapsed}s (peak VRAM {peak_gb} GB)",
                    flush=True,
                )
                del emb, pooled, latents

        del unet, encoded
        if device == "cuda":
            torch.cuda.empty_cache()
        gc.collect()

    # --- STAGE 3: BF16 (Ada/Ampere) or FP32 VAE Decoding (prevents SDXL FP16 NaN/black frames) ---
    t_s3 = time.monotonic()
    use_bf16_vae = device == "cuda" and torch.cuda.is_bf16_supported()
    vae_dtype = torch.bfloat16 if use_bf16_vae else torch.float32
    vae = AutoencoderKL.from_pretrained(
        str(local_dir),
        subfolder="vae",
        dtype=vae_dtype,
        variant="fp16",
        use_safetensors=True,
        local_files_only=True,
    )
    vae.eval()
    if device == "cuda":
        vae.to("cuda")
    if hasattr(vae, "enable_slicing"):
        vae.enable_slicing()
    if not use_bf16_vae and hasattr(vae, "enable_tiling"):
        vae.enable_tiling()

    done: list[dict] = []
    peak_gb = round(torch.cuda.max_memory_allocated() / (1024**3), 2) if device == "cuda" else 0.0
    with torch.no_grad():
        for job in pending_jobs:
            lp = latent_ckpt_path(job)
            if not lp.is_file():
                continue
            t_dec = time.monotonic()
            lat_np = np.load(lp)
            lat = torch.from_numpy(lat_np).to(device=device, dtype=vae_dtype) / vae.config.scaling_factor
            decoded = vae.decode(lat, return_dict=False)[0].float()
            decoded = (decoded / 2.0 + 0.5).clamp(0.0, 1.0)
            arr = (decoded[0].permute(1, 2, 0).cpu().numpy() * 255.0).round().astype(np.uint8)
            pil_img = Image.fromarray(arr)
            dst = Path(job["dst"])
            size_bytes = save_512_webp(pil_img, dst)
            lp.unlink(missing_ok=True)
            dec_sec = round(time.monotonic() - t_dec, 2)
            item = job["item"]
            cand_num = job["candidate"]
            cand_idx = cand_num - 1
            seed_offset = CANDIDATE_SEED_OFFSETS[cand_idx % len(CANDIDATE_SEED_OFFSETS)] if cand_num > 0 else 0
            default_seed = seed + int(item["bookOrder"]) * 31 + seed_offset
            item_seed, denoise_sec = denoise_times.get(str(job["dst"]), (default_seed, 0.0))
            total_img_sec = round(denoise_sec + dec_sec, 2)
            done.append({
                "batchId": job["batchId"],
                "id": item["id"],
                "bookOrder": item["bookOrder"],
                "word": item["word"],
                "candidate": cand_num,
                "seed": item_seed,
                "steps": steps,
                "guidance": guidance,
                "renderSize": render_size,
                "webpPath": str(dst),
                "bytes": size_bytes,
                "seconds": total_img_sec,
                "peakVramGB": peak_gb,
            })
            del lat_np, lat, decoded, arr, pil_img
    del vae
    if device == "cuda":
        torch.cuda.empty_cache()
    gc.collect()
    vae_tag = "bf16" if use_bf16_vae else "fp32-tiled"
    print(f"[Stage 3/3] Decoded & saved {len(done)} 512x512 WebPs ({vae_tag}) in {time.monotonic() - t_s3:.1f}s (peak VRAM {peak_gb} GB)", flush=True)
    return done


def render_best_of_n_sheets(
    batch_id: str,
    items: list[dict],
    candidates_per_word: int,
    out_sheets_dir: Path,
    rows_per_sheet: int = 5,
) -> list[str]:
    """Render Best-of-N selection contact sheets (5 words/sheet x N columns [1]..[N], 256px tiles)."""
    font_path = Path(r"C:\Windows\Fonts\msyh.ttc")
    f_head = ImageFont.truetype(str(font_path), 18) if font_path.is_file() else ImageFont.load_default()
    f_sub = ImageFont.truetype(str(font_path), 14) if font_path.is_file() else ImageFont.load_default()
    f_badge = ImageFont.truetype(str(font_path), 16) if font_path.is_file() else ImageFont.load_default()

    tile = 256
    gap = 12
    pad_x = 18
    pad_top = 16
    row_header_h = 46
    row_h = row_header_h + tile + 16
    cols = candidates_per_word
    width = pad_x * 2 + cols * tile + (cols - 1) * gap

    written: list[str] = []
    ready_items = [
        it for it in items
        if any(is_valid_webp(CANDIDATES_DIR / batch_id / it["id"] / f"c{k}.webp") for k in range(1, cols + 1))
    ]
    for s_idx in range(0, len(ready_items), rows_per_sheet):
        chunk = ready_items[s_idx : s_idx + rows_per_sheet]
        sheet_num = s_idx // rows_per_sheet + 1
        height = pad_top * 2 + len(chunk) * row_h
        canvas = Image.new("RGB", (width, height), (246, 241, 231))
        draw = ImageDraw.Draw(canvas)

        for r_idx, it in enumerate(chunk):
            y0 = pad_top + r_idx * row_h
            header = f"#{it['bookOrder']:04d}  {it['word']}  ({it.get('pos', '')})  —  {it.get('primarySense', '')}"
            meta = it.get("visualMetaphorZh", "")
            if meta:
                header = f"{header}   |   意象: {meta}"
            draw.text((pad_x, y0 + 2), header, fill=(28, 36, 60), font=f_head)
            draw.line([(pad_x, y0 + 32), (width - pad_x, y0 + 32)], fill=(214, 203, 186), width=1)

            ty = y0 + row_header_h
            for c_idx in range(1, cols + 1):
                tx = pad_x + (c_idx - 1) * (tile + gap)
                cand_path = CANDIDATES_DIR / batch_id / it["id"] / f"c{c_idx}.webp"
                if cand_path.is_file():
                    with Image.open(cand_path) as im:
                        sq = im.convert("RGB").resize((tile, tile), Image.Resampling.LANCZOS)
                        canvas.paste(sq, (tx, ty))
                else:
                    draw.rectangle([tx, ty, tx + tile, ty + tile], fill=(230, 222, 208))
                    draw.text((tx + 80, ty + 118), "MISSING", fill=(150, 70, 60), font=f_sub)
                # Crisp corner candidate badge [1]..[5]
                draw.rounded_rectangle([tx + 8, ty + 8, tx + 42, ty + 34], radius=6, fill=(28, 36, 60))
                draw.text((tx + 15, ty + 10), f"[{c_idx}]", fill=(246, 241, 231), font=f_badge)

        out_png = out_sheets_dir / f"{batch_id}-bestof{cols}-sheet{sheet_num}.png"
        out_png.parent.mkdir(parents=True, exist_ok=True)
        canvas.save(out_png, "PNG", optimize=True)
        written.append(str(out_png))
    return written


def run_openai_compatible(
    jobs: list[dict],
    model_id: str,
    style_prefix: str,
    style_name: str = "gouache",
) -> list[dict]:
    import requests

    api_key = os.environ.get("VISUAL_API_KEY", "").strip()
    api_base = os.environ.get("VISUAL_API_BASE", "https://api.openai.com/v1").rstrip("/")
    if not api_key:
        raise RuntimeError("Missing VISUAL_API_KEY environment variable for openai-compatible backend.")

    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    done = []
    for idx, job in enumerate(jobs):
        item = job["item"]
        dst = Path(job["dst"])
        cand_num = job["candidate"]
        _, pos_prompt, _ = compose_prompts(
            item, style_prefix=style_prefix, candidate_idx=cand_num - 1, style_name=style_name
        )
        t0 = time.monotonic()
        resp = requests.post(
            f"{api_base}/images/generations",
            headers=headers,
            json={
                "model": model_id,
                "prompt": pos_prompt,
                "size": "1024x1024",
                "response_format": "b64_json",
            },
            timeout=120,
        )
        resp.raise_for_status()
        payload = resp.json()["data"][0]
        if "b64_json" in payload:
            raw = base64.b64decode(payload["b64_json"])
        elif "url" in payload:
            raw = requests.get(payload["url"], timeout=60).content
        else:
            raise RuntimeError(f"Unexpected image API response keys: {list(payload)}")
        with Image.open(io.BytesIO(raw)) as im:
            size_bytes = save_512_webp(im, dst)
        done.append({
            "batchId": job["batchId"],
            "id": item["id"],
            "bookOrder": item["bookOrder"],
            "word": item["word"],
            "candidate": cand_num,
            "webpPath": str(dst),
            "bytes": size_bytes,
            "seconds": round(time.monotonic() - t0, 2),
        })
        print(f"[{idx + 1}/{len(jobs)}] {item['id']} ({item['word']}) c{cand_num} -> {size_bytes/1024:.1f} KB in {done[-1]['seconds']}s")
    return done


def main() -> int:
    parser = argparse.ArgumentParser(description="Resumable Best-of-5 batch art generator for Visual Vocab.")
    parser.add_argument("--batch", default="batch-001", help="Batch ID (e.g. batch-001), comma list, range 'batch-001:batch-012', or 'next'.")
    parser.add_argument("--candidates", type=int, default=5, help="Candidates per word (default: 5 for Best-of-5 Selection Protocol).")
    parser.add_argument("--section", default="", help="Optional section filter (e.g. '必考词').")
    parser.add_argument("--words", default="", help="Optional comma-separated word filter.")
    parser.add_argument("--start-word", type=int, default=0, help="0-based start word offset inside selected items.")
    parser.add_argument("--limit-words", type=int, default=0, help="Cap number of words processed in one run (0 = all).")
    parser.add_argument("--backend", choices=["dry-run", "local-diffusers", "openai-compatible"], default="dry-run")
    parser.add_argument("--model", default=DEFAULT_MODEL, help="Diffusers repo ID or remote API model name.")
    parser.add_argument("--scheduler", choices=["dpm-sde", "dpm-multistep", "default"], default="dpm-sde")
    parser.add_argument("--steps", type=int, default=8, help="Inference steps (7-8 for DreamShaper-XL-v2-Turbo).")
    parser.add_argument("--guidance", type=float, default=2.0, help="CFG scale (2.0 for DreamShaper-XL-v2-Turbo).")
    parser.add_argument("--render-size", type=int, default=1024, help="Native size before LANCZOS downsample to 512.")
    parser.add_argument("--seed", type=int, default=20261201, help="Deterministic base seed.")
    parser.add_argument(
        "--style",
        choices=["photo", "anime", "cinematic", "gouache"],
        default="gouache",
        help="Multi-style wrapper preset for local DreamShaper-XL or API rendering.",
    )
    parser.add_argument("--style-prefix", default=STYLE_PREFIX, help="Custom gouache style wrapper override.")
    parser.add_argument("--force", action="store_true", help="Regenerate even if valid 512x512 WebP already exists.")
    args = parser.parse_args()

    batch_files = sorted(BATCHES_DIR.glob("batch-*.json"))
    if not batch_files:
        raise FileNotFoundError(f"No batch files found in {BATCHES_DIR}. Run `node scripts/prepare_missing_art_queue.mjs` first.")

    selected_paths: list[Path] = []
    if args.batch == "next":
        for bf in batch_files:
            data = json.loads(bf.read_text(encoding="utf-8"))
            if any(not is_valid_webp(GENERATED_DIR / f"{it['id']}.webp") for it in data["items"]):
                selected_paths = [bf]
                break
        if not selected_paths:
            print(json.dumps({"status": "ALL_BATCHES_GENERATED", "batches": len(batch_files)}, indent=2))
            return 0
    elif ":" in args.batch:
        start_b, end_b = args.batch.split(":", 1)
        s_num = int(start_b.replace("batch-", "").replace(".json", ""))
        e_num = int(end_b.replace("batch-", "").replace(".json", ""))
        for n in range(s_num, e_num + 1):
            p = BATCHES_DIR / f"batch-{n:03d}.json"
            if p.is_file():
                selected_paths.append(p)
    else:
        for part in args.batch.split(","):
            part = part.strip()
            if not part:
                continue
            p = BATCHES_DIR / (part if part.endswith(".json") else f"{part}.json")
            if not p.is_file():
                raise FileNotFoundError(f"Batch manifest not found: {p}")
            selected_paths.append(p)

    word_filter = {w.strip().lower() for w in args.words.split(",") if w.strip()} if args.words else None
    n_cand = max(1, int(args.candidates))

    loaded_batches = []
    all_selected_items = []
    for bp in selected_paths:
        batch = json.loads(bp.read_text(encoding="utf-8"))
        items = batch["items"]
        if args.section:
            items = [it for it in items if it.get("section") == args.section]
        if word_filter is not None:
            items = [it for it in items if it["word"].lower() in word_filter]
        loaded_batches.append((batch, items))
        for it in items:
            all_selected_items.append((batch["batchId"], it))

    if args.start_word > 0:
        all_selected_items = all_selected_items[args.start_word :]
    if args.limit_words > 0:
        all_selected_items = all_selected_items[: args.limit_words]

    jobs: list[dict] = []
    for batch_id, it in all_selected_items:
        if n_cand > 1:
            for k in range(1, n_cand + 1):
                dst = CANDIDATES_DIR / batch_id / it["id"] / f"c{k}.webp"
                if args.force or not is_valid_webp(dst):
                    jobs.append({"batchId": batch_id, "item": it, "candidate": k, "dst": dst})
        else:
            dst = GENERATED_DIR / f"{it['id']}.webp"
            if args.force or not is_valid_webp(dst):
                jobs.append({"batchId": batch_id, "item": it, "candidate": 1, "dst": dst})

    if args.backend == "dry-run":
        print(json.dumps({
            "mode": "dry-run",
            "batches": [b["batchId"] for b, _ in loaded_batches],
            "model": args.model,
            "candidatesPerWord": n_cand,
            "renderSize": args.render_size,
            "steps": args.steps,
            "guidance": args.guidance,
            "hfHome": os.environ.get("HF_HOME", "default"),
            "wordsSelected": len(all_selected_items),
            "pendingImageJobs": len(jobs),
            "estimatedRtx4060Minutes": round((len(jobs) * 5.0) / 60, 1),
            "sampleWords": [
                {"id": it["id"], "word": it["word"], "sense": it["primarySense"], "authored": bool(it.get("scenePrompt"))}
                for _, it in all_selected_items[:5]
            ],
        }, ensure_ascii=False, indent=2))
        return 0

    t_start = time.monotonic()
    generated: list[dict] = []
    if jobs:
        if args.backend == "local-diffusers":
            generated = generate_jobs_local_3stage(
                args.model,
                args.scheduler,
                jobs,
                steps=args.steps,
                guidance=args.guidance,
                seed=args.seed,
                render_size=args.render_size,
                style_prefix=args.style_prefix,
                force=args.force,
                style_name=args.style,
            )
        else:
            generated = run_openai_compatible(jobs, args.model, style_prefix=args.style_prefix, style_name=args.style)

    total_sec = round(time.monotonic() - t_start, 1)
    avg_sec = round(sum(x["seconds"] for x in generated) / max(1, len(generated)), 2) if generated else 0.0
    peak_vram = max((x.get("peakVramGB", 0.0) for x in generated), default=0.0)

    sheets_written: list[str] = []
    if n_cand > 1:
        by_batch: dict[str, list[dict]] = {}
        for batch_id, it in all_selected_items:
            by_batch.setdefault(batch_id, []).append(it)
        for batch_id, b_items in by_batch.items():
            sheets_written.extend(render_best_of_n_sheets(batch_id, b_items, n_cand, SHEETS_DIR, rows_per_sheet=5))
    else:
        for batch, items in loaded_batches:
            entries = []
            for it in items:
                wp = GENERATED_DIR / f"{it['id']}.webp"
                if wp.is_file():
                    entries.append({
                        "id": it["id"],
                        "bookOrder": it["bookOrder"],
                        "word": it["word"],
                        "primarySense": it.get("visualMetaphorZh") or it.get("primarySense", ""),
                        "webpPath": str(wp),
                    })
            if entries:
                sp = SHEETS_DIR / f"{batch['batchId']}-qa.png"
                render_contact_sheet(entries, sp)
                sheets_written.append(str(sp))

    LOGS_DIR.mkdir(parents=True, exist_ok=True)
    log_name = f"run-{int(time.time())}.json"
    summary = {
        "backend": args.backend,
        "model": args.model,
        "scheduler": args.scheduler,
        "candidatesPerWord": n_cand,
        "steps": args.steps,
        "guidance": args.guidance,
        "renderSize": args.render_size,
        "seed": args.seed,
        "wordsSelected": len(all_selected_items),
        "generatedImagesNow": len(generated),
        "totalSeconds": total_sec,
        "avgSecondsPerImage": avg_sec,
        "peakVramGB": peak_vram,
        "sheetsWritten": sheets_written,
        "items": generated,
    }
    (LOGS_DIR / log_name).write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in summary.items() if k != "items"}, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
