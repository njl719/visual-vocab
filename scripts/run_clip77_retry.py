#!/usr/bin/env python3
"""CLIP-77 front-loaded concrete multi-style retry on RTX 4060 (steps=10, guidance=2.8, N=3 seeds).

Eliminates OpenCLIP-bigG truncation (>77 tokens) and verbose meta-openers across 40 hand-selected
concrete/scenic words from the Wave 7 cloud-escalate backlog, preserving full Spec v2.2 3-judge
provenance from each word's source sprint.
"""
from __future__ import annotations

import argparse
import gc
import json
import sys
import time
from datetime import datetime, timezone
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

WORK_DIR = ROOT / ".local/image-audit/rollout-clip77-retry"

# 40 concrete, single-subject, zero-text-friendly words with front-loaded scenes (<=38 words each!)
CURATED_40: list[dict[str, str]] = [
    # --- Sprint 2 (6) ---
    {
        "sprint": "rollout-req-s2",
        "id": "rb27-examine-1289",
        "style": "photo",
        "scene": "jeweler inspecting a sparkling uncut diamond closely through a small brass handheld loupe under a warm desk lamp, razor-sharp studio macro focus",
    },
    {
        "sprint": "rollout-req-s2",
        "id": "rb27-preliminary-1304",
        "style": "photo",
        "scene": "rough unfinished wet terracotta clay bust early draft sitting beside wooden sculpting tools on a sunlit studio workbench, crisp workshop light",
    },
    {
        "sprint": "rollout-req-s2",
        "id": "rb27-stance-1325",
        "style": "cinematic",
        "scene": "resolute speaker standing tall with firmly planted boots and raised fist atop a sunlit marble podium facing a dark silhouetted audience below",
    },
    {
        "sprint": "rollout-req-s2",
        "id": "rb27-statute-1335",
        "style": "cinematic",
        "scene": "heavy blank leather law tome beside gleaming golden balance scales and polished mahogany gavel on a carved marble pedestal in dramatic sunbeam",
    },
    {
        "sprint": "rollout-req-s2",
        "id": "rb27-assassinate-1348",
        "style": "cinematic",
        "scene": "shadowed hooded assassin stepping silently from behind a moonlit marble pillar gripping a gleaming dagger aimed toward an unsuspecting cloaked noble ahead",
    },
    {
        "sprint": "rollout-req-s2",
        "id": "rb27-condense-1360",
        "style": "photo",
        "scene": "glistening crystal water droplets beaded densely across the frosted cold exterior of an ice-filled clear glass pitcher in warm humid morning sunlight",
    },
    # --- Sprint 3 (17) ---
    {
        "sprint": "rollout-req-s3",
        "id": "rb27-overcome-1387",
        "style": "anime",
        "scene": "determined young mountaineer hauling upward over a steep jagged cliff edge into blazing golden sunrise light above swirling clouds, triumphant climb",
    },
    {
        "sprint": "rollout-req-s3",
        "id": "rb27-potential-1392",
        "style": "cinematic",
        "scene": "single glowing golden acorn resting on mossy sunlit soil casting the colossal dark shadow of a towering ancient oak tree across the ground",
    },
    {
        "sprint": "rollout-req-s3",
        "id": "rb27-constitution-1400",
        "style": "cinematic",
        "scene": "rolled blank cream parchment scroll bound with crimson silk ribbon and bright red wax seal resting on marble steps before a classical domed capitol",
    },
    {
        "sprint": "rollout-req-s3",
        "id": "rb27-enterprise-1416",
        "style": "photo",
        "scene": "gleaming modern glass corporate headquarters tower reflected in a calm sunlit stone plaza fountain, clean blank unbranded glass facade, golden hour",
    },
    {
        "sprint": "rollout-req-s3",
        "id": "rb27-pose-1453",
        "style": "cinematic",
        "scene": "colossal jagged dark boulder teetering precariously on a narrow rocky cliff overhang directly above a tiny warm-lit valley cottage far below",
    },
    {
        "sprint": "rollout-req-s3",
        "id": "rb27-possession-1457",
        "style": "photo",
        "scene": "open plain vintage wooden keepsake box on sunlit linen holding a gleaming brass pocket watch, pearl necklace, antique keys, and small leather compass",
    },
    {
        "sprint": "rollout-req-s3",
        "id": "rb27-epic-1486",
        "style": "cinematic",
        "scene": "ancient carved Viking longship with billowing crimson sail braving colossal emerald storm waves beneath lightning-lit mythic clouds and soaring eagles",
    },
    {
        "sprint": "rollout-req-s3",
        "id": "rb27-epidemic-1487",
        "style": "cinematic",
        "scene": "aerial twilight view of clustered terracotta village rooftops as eerie glowing amber contagion spores drift outward across neighboring lanes from central square",
    },
    {
        "sprint": "rollout-req-s3",
        "id": "rb27-militant-1499",
        "style": "cinematic",
        "scene": "fierce armored warrior striding forward through windblown embers gripping a tall iron spear and battle shield with intense combative gaze",
    },
    {
        "sprint": "rollout-req-s3",
        "id": "rb27-reveal-1577",
        "style": "cinematic",
        "scene": "heavy crimson velvet stage curtains swept wide open to unveil a radiant glowing golden gemstone on a sunlit stone pedestal in dramatic spotlight",
    },
    {
        "sprint": "rollout-req-s3",
        "id": "rb27-revenue-1580",
        "style": "cinematic",
        "scene": "three shining streams of gold coins flowing down carved stone channels from miniature sailing ship, mill, and orchard into a central glowing treasury vault",
    },
    {
        "sprint": "rollout-req-s3",
        "id": "rb27-converge-1621",
        "style": "photo",
        "scene": "sweeping aerial golden-hour photograph of four distinct tree-lined winding country roads merging smoothly into one bright central circular stone plaza",
    },
    {
        "sprint": "rollout-req-s3",
        "id": "rb27-doom-1627",
        "style": "cinematic",
        "scene": "tiny tattered wooden sailboat spiraling inexorably toward the dark roaring funnel of a colossal churning ocean whirlpool beneath crimson storm clouds",
    },
    {
        "sprint": "rollout-req-s3",
        "id": "rb27-procession-1635",
        "style": "photo",
        "scene": "sweeping twilight photograph of a long curving single-file parade of robed villagers carrying warm glowing paper lanterns winding up a misty hillside path",
    },
    {
        "sprint": "rollout-req-s3",
        "id": "rb27-proclaim-1636",
        "style": "cinematic",
        "scene": "regal herald standing high on a sunlit stone castle balcony lifting a gleaming brass trumpet toward a gathered sunlit courtyard crowd below",
    },
    {
        "sprint": "rollout-req-s3",
        "id": "rb27-overturn-1680",
        "style": "photo",
        "scene": "bright crimson wooden rowboat flipped completely upside down mid-capsize in churning white river rapids with wooden oars tumbling in sunlit spray",
    },
    {
        "sprint": "rollout-req-s3",
        "id": "rb27-pursue-1683",
        "style": "anime",
        "scene": "over-the-shoulder view of a determined young runner sprinting up a sunlit hillside meadow chasing a radiant floating golden lantern gliding ahead",
    },
    # --- Sprint 4 (9) ---
    {
        "sprint": "rollout-req-s4",
        "id": "rb27-surveillance-1708",
        "style": "photo",
        "scene": "sleek white wall-mounted CCTV security camera with glowing crimson indicator LED angled down a moody rain-slicked cobblestone alley at dusk",
    },
    {
        "sprint": "rollout-req-s4",
        "id": "rb27-sustain-1716",
        "style": "photo",
        "scene": "handmade terracotta clay pitcher tilting to pour a glistening steady stream of clear water onto a vibrant green sapling in cracked dry desert soil",
    },
    {
        "sprint": "rollout-req-s4",
        "id": "rb27-resistance-1739",
        "style": "cinematic",
        "scene": "lone terracotta-cloaked figure bracing both boots deep in rocky earth and pushing both palms hard against a colossal rolling dark boulder downhill",
    },
    {
        "sprint": "rollout-req-s4",
        "id": "rb27-superficial-1768",
        "style": "cinematic",
        "scene": "cross-section cutaway of a deep sapphire lake contrasting bright shallow surface ripples above against colossal glowing sunken ancient temple ruins deep below",
    },
    {
        "sprint": "rollout-req-s4",
        "id": "rb27-trigger-1773",
        "style": "photo",
        "scene": "single outstretched fingertip lightly tapping the first upright terracotta wooden domino, setting off a curving rippling cascade of falling dominoes on oak table",
    },
    {
        "sprint": "rollout-req-s4",
        "id": "rb27-propel-1790",
        "style": "photo",
        "scene": "sleek wooden speedboat surging swiftly across deep cobalt ocean as a powerful churning white foaming stern propeller jet blasts water behind it",
    },
    {
        "sprint": "rollout-req-s4",
        "id": "rb27-exposure-1824",
        "style": "photo",
        "scene": "lone traveler wrapped only in a thin ochre scarf hunching shivering on a bare treeless rocky mountain ridge lashed by slanting cold storm rain",
    },
    {
        "sprint": "rollout-req-s4",
        "id": "rb27-interior-1842",
        "style": "photo",
        "scene": "cozy sunlit rustic living room inside viewed straight through a wide-open wooden doorway: warm terracotta tiles, plush ochre armchair, round oak table, potted fern",
    },
    {
        "sprint": "rollout-req-s4",
        "id": "rb27-internal-1843",
        "style": "photo",
        "scene": "open antique smooth blank brass pocket watch casing resting on oak wood, hinged back wide open exposing clean interlocking golden gears and copper coils inside",
    },
    # --- Upgrade-40 (8) ---
    {
        "sprint": "rollout-upgrade-40",
        "id": "rb27-defy-196",
        "style": "cinematic",
        "scene": "fearless lone figure standing front-facing atop a windswept crag raising a blazing golden torch defiantly skyward against towering dark storm lightning",
    },
    {
        "sprint": "rollout-upgrade-40",
        "id": "rb27-engagement-682",
        "style": "photo",
        "scene": "open navy velvet jewelry box holding a sparkling solitaire diamond engagement ring beside soft white garden roses on a sunlit linen table, shallow bokeh",
    },
    {
        "sprint": "rollout-upgrade-40",
        "id": "rb27-breakdown-834",
        "style": "photo",
        "scene": "vintage blue sedan halted on a quiet rural roadside shoulder with its front engine hood propped wide open and thick white steam billowing upward",
    },
    {
        "sprint": "rollout-upgrade-40",
        "id": "rb27-origin-927",
        "style": "photo",
        "scene": "crystal-clear mountain spring water bubbling cleanly upward out of lush mossy dark granite rocks to form the narrow beginning of a sunlit forest stream",
    },
    {
        "sprint": "rollout-upgrade-40",
        "id": "rb27-setback-948",
        "style": "cinematic",
        "scene": "lone cloaked traveler halting at the edge of a freshly collapsed stone arch bridge broken cleanly across a misty gorge, blocking the mountain trail",
    },
    {
        "sprint": "rollout-upgrade-40",
        "id": "rb27-arise-1091",
        "style": "cinematic",
        "scene": "golden dawn sun breaking over calm misty hills as luminous fresh lotus buds and radiant amber light rays rise gently from tranquil morning water",
    },
    {
        "sprint": "rollout-upgrade-40",
        "id": "rb27-disable-1364",
        "style": "cinematic",
        "scene": "heavy antique brass clockwork gearwheel cleanly snapped in half with a wedged iron spike jamming the halted mechanism on a dark workbench, moody rim light",
    },
    {
        "sprint": "rollout-upgrade-40",
        "id": "rb27-intensity-1837",
        "style": "photo",
        "scene": "white-hot blacksmith forge fire roaring fiercely as blinding streams of glowing golden sparks erupt explosively from a red-hot iron bar struck on an anvil",
    },
]

STYLE_ANCHOR_SHORT = {
    "photo": "National Geographic editorial photo",
    "anime": "Makoto Shinkai Ghibli anime key visual",
    "cinematic": "dramatic chiaroscuro cinematic illustration",
}
STYLE_BADGE = {
    "photo": ("GEN PHOTO", (26, 82, 132)),
    "anime": ("GEN ANIME", (182, 54, 72)),
    "cinematic": ("GEN CINEMATIC", (170, 98, 22)),
}
SEED_OFFSETS = [211, 6131, 14717]
SEED_NUANCES = ["crisp rim light", "vivid composition", "rich depth"]


def build_briefs_metadata() -> list[dict[str, Any]]:
    cache: dict[str, dict[str, Any]] = {}
    briefs: list[dict[str, Any]] = []
    for item in CURATED_40:
        sp = item["sprint"]
        if sp not in cache:
            p = ROOT / ".local/image-audit" / sp / "jury/generation-briefs.json"
            d = json.loads(p.read_text(encoding="utf-8"))
            cache[sp] = {b["id"]: b for b in d["generateBriefs"]}
        orig = cache[sp][item["id"]]
        style_key = item["style"]
        rec_style = "cinematic-illustration" if style_key == "cinematic" else style_key
        briefs.append({
            "id": orig["id"],
            "sprint": sp,
            "bookOrder": orig["bookOrder"],
            "word": orig["word"],
            "pos": orig.get("pos", ""),
            "primarySense": orig["primarySense"],
            "recommendedStyle": rec_style,
            "styleKey": style_key,
            "votes": orig["votes"],
            "scene": item["scene"],
            "prompt": f"{item['scene']}, {STYLE_ANCHOR_SHORT[style_key]}, strictly zero text",
        })
    return briefs


def compose_frontloaded_prompts(b: dict[str, Any], seed_idx: int) -> tuple[str, str, str]:
    style_key = b["styleKey"]
    preset = STYLE_PRESETS[style_key]
    nuance = SEED_NUANCES[seed_idx % len(SEED_NUANCES)]
    # FRONT-LOADED: concrete visual subject in tokens 1..38, style cue & nuance after -> ALWAYS <= 68 tokens!
    pos_l = f"{b['scene']}, {STYLE_ANCHOR_SHORT[style_key]}, {nuance}, no text"
    pos_g = f"{b['scene']}, {STYLE_ANCHOR_SHORT[style_key]}, {nuance}, clean focus, no text"
    neg = "text, letters, numbers, words, watermark, signature, logo, signage, roman numerals, frame, border, split panel, collage, blurry, extra fingers, fused hands, deformed anatomy, low quality"
    return pos_l, pos_g, neg


def render_sheets(briefs: list[dict[str, Any]], seeds: int, words_per_sheet: int = 4) -> list[str]:
    sheets_dir = WORK_DIR / "sheets"
    sheets_dir.mkdir(parents=True, exist_ok=True)
    gen_dir = WORK_DIR / "critique-gen"
    font_path = Path(r"C:\Windows\Fonts\msyh.ttc")
    f_t = ImageFont.truetype(str(font_path), 19) if font_path.is_file() else ImageFont.load_default()
    f_w = ImageFont.truetype(str(font_path), 16) if font_path.is_file() else ImageFont.load_default()
    f_s = ImageFont.truetype(str(font_path), 13) if font_path.is_file() else ImageFont.load_default()
    f_b = ImageFont.truetype(str(font_path), 11) if font_path.is_file() else ImageFont.load_default()

    tile = 320
    pad = 12
    row_hdr = 42
    top_h = 46
    out_paths: list[str] = []

    for s_idx in range(0, len(briefs), words_per_sheet):
        chunk = briefs[s_idx : s_idx + words_per_sheet]
        sheet_num = s_idx // words_per_sheet + 1
        w_canvas = pad + seeds * (tile + pad)
        h_canvas = top_h + len(chunk) * (row_hdr + tile + pad) + pad
        canvas = Image.new("RGB", (w_canvas, h_canvas), (247, 244, 238))
        draw = ImageDraw.Draw(canvas)
        draw.text(
            (pad, 12),
            f"CLIP-77 Front-Loaded Retry · Sheet {sheet_num:02d} (words {s_idx + 1}..{s_idx + len(chunk)} of {len(briefs)}) · Pick g1 / g2 / g3 ONLY if Showcase-grade, else CLOUD_ESCALATE",
            fill=(24, 32, 54),
            font=f_t,
        )

        for r_i, b in enumerate(chunk):
            ry = top_h + r_i * (row_hdr + tile + pad)
            badge_txt, badge_col = STYLE_BADGE[b["styleKey"]]
            bw = max(84, len(badge_txt) * 8 + 14)
            draw.rounded_rectangle([pad, ry + 6, pad + bw, ry + 28], radius=4, fill=badge_col)
            draw.text((pad + 8, ry + 10), badge_txt, fill=(252, 250, 246), font=f_b)
            draw.text(
                (pad + bw + 10, ry + 4),
                f"#{b['bookOrder']:04d} {b['word']} ({b['id']}) — {b['primarySense']} [{b['sprint']}]",
                fill=(24, 32, 54),
                font=f_w,
            )
            for k in range(1, seeds + 1):
                tx = pad + (k - 1) * (tile + pad)
                ty = ry + row_hdr
                img_p = gen_dir / b["id"] / f"g{k}.webp"
                if img_p.is_file():
                    with Image.open(img_p) as im:
                        canvas.paste(im.convert("RGB").resize((tile, tile), Image.Resampling.LANCZOS), (tx, ty))
                draw.rounded_rectangle([tx + 8, ty + 8, tx + 44, ty + 30], radius=4, fill=(20, 24, 36))
                draw.text((tx + 16, ty + 11), f"g{k}", fill=(255, 248, 230), font=f_s)

        out_p = sheets_dir / f"clip77-sheet-{sheet_num:02d}.png"
        canvas.save(out_p, "PNG", optimize=True)
        out_paths.append(str(out_p))
    return out_paths


def main() -> int:
    parser = argparse.ArgumentParser(description="Run CLIP-77 front-loaded RTX 4060 retry batch.")
    parser.add_argument("--seeds", type=int, default=3)
    parser.add_argument("--steps", type=int, default=10)
    parser.add_argument("--guidance", type=float, default=2.8)
    parser.add_argument("--base-seed", type=int, default=770001)
    parser.add_argument("--render-size", type=int, default=1024)
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()

    WORK_DIR.mkdir(parents=True, exist_ok=True)
    (WORK_DIR / "jury").mkdir(parents=True, exist_ok=True)
    briefs = build_briefs_metadata()

    # Save generation-briefs.json in exact schema compatible with ingest_critique_gen_verdicts.py!
    briefs_out = {
        "schemaVersion": 1,
        "workDir": str(WORK_DIR),
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "totalWords": len(briefs),
        "totalToGenerate": len(briefs),
        "generateBriefs": briefs,
    }
    (WORK_DIR / "jury/generation-briefs.json").write_text(
        json.dumps(briefs_out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    import torch
    from diffusers import AutoencoderKL, DPMSolverSinglestepScheduler, StableDiffusionXLPipeline

    snap = resolve_local_snapshot(DEFAULT_MODEL)
    gen_dir = WORK_DIR / "critique-gen"
    gen_dir.mkdir(parents=True, exist_ok=True)

    jobs: list[dict[str, Any]] = []
    for b in briefs:
        for s_idx in range(1, args.seeds + 1):
            dst = gen_dir / b["id"] / f"g{s_idx}.webp"
            if args.force or not is_valid_webp(dst):
                jobs.append({"brief": b, "seedIdx": s_idx, "dst": dst})

    def latent_path(job: dict[str, Any]) -> Path:
        return Path(job["dst"]).with_suffix(".latent.npy")

    t0 = time.time()
    peak_vram = 0.0

    if jobs:
        need_denoise = [j for j in jobs if args.force or not latent_path(j).is_file()]
        encoded: list[tuple[torch.Tensor, torch.Tensor, torch.Tensor, torch.Tensor]] = []

        if need_denoise:
            # Stage 1: Verify ZERO CLIP-77 truncation on BOTH tokenizers and encode!
            t_enc = time.time()
            pipe = StableDiffusionXLPipeline.from_pretrained(
                snap,
                unet=None,
                vae=None,
                torch_dtype=torch.float16,
                variant="fp16",
                use_safetensors=True,
                local_files_only=True,
            ).to("cuda")
            max_l, max_g = 0, 0
            for j in need_denoise:
                pl, pg, neg = compose_frontloaded_prompts(j["brief"], j["seedIdx"] - 1)
                nl = len(pipe.tokenizer.encode(pl))
                ng = len(pipe.tokenizer_2.encode(pg))
                max_l = max(max_l, nl)
                max_g = max(max_g, ng)
                if nl > 77 or ng > 77:
                    raise ValueError(f"CLIP-77 overflow on {j['brief']['word']}: L={nl}, G={ng}")
                with torch.inference_mode():
                    pe, npe, ppe, nppe = pipe.encode_prompt(
                        prompt=pl,
                        prompt_2=pg,
                        negative_prompt=neg,
                        negative_prompt_2=neg,
                        device="cuda",
                        num_images_per_prompt=1,
                        do_classifier_free_guidance=True,
                    )
                encoded.append((pe.cpu(), npe.cpu(), ppe.cpu(), nppe.cpu()))
            peak_vram = max(peak_vram, torch.cuda.max_memory_allocated() / 1e9)
            print(f"[Stage 1/3] Encoded {len(encoded)} front-loaded prompts in {time.time() - t_enc:.1f}s (max tokens L={max_l}/77, G={max_g}/77 — ZERO truncation!)", flush=True)
            del pipe
            gc.collect()
            torch.cuda.empty_cache()

            # Stage 2: Stream UNet FP16 to CUDA and denoise with atomic latent checkpointing
            t_u = time.time()
            unet = _stream_unet_fp16_win64(Path(snap) / "unet", torch, target_device="cuda")
            unet.eval()
            scheduler = DPMSolverSinglestepScheduler.from_pretrained(
                str(Path(snap) / "scheduler"), use_karras_sigmas=True, lower_order_final=True
            )
            h_lat = args.render_size // 8
            w_lat = args.render_size // 8
            add_time_ids = torch.tensor(
                [[args.render_size, args.render_size, 0, 0, args.render_size, args.render_size]],
                dtype=torch.float16,
                device="cuda",
            )
            print(f"[Stage 2/3] UNet resident on cuda ({torch.cuda.memory_allocated() / 1e9:.2f} GB VRAM) in {time.time() - t_u:.1f}s; denoising {len(need_denoise)} latents (steps={args.steps}, cfg={args.guidance})...", flush=True)

            for idx, (j, (pe, npe, ppe, nppe)) in enumerate(zip(need_denoise, encoded), start=1):
                b = j["brief"]
                s_idx = j["seedIdx"]
                seed = args.base_seed + int(b["bookOrder"]) * 101 + SEED_OFFSETS[(s_idx - 1) % len(SEED_OFFSETS)]
                gen = torch.Generator(device="cuda").manual_seed(seed)
                scheduler.set_timesteps(args.steps, device="cuda")
                latents = torch.randn((1, 4, h_lat, w_lat), generator=gen, device="cuda", dtype=torch.float16) * scheduler.init_noise_sigma
                pe_g, npe_g, ppe_g, nppe_g = pe.to("cuda"), npe.to("cuda"), ppe.to("cuda"), nppe.to("cuda")
                t_i = time.time()
                with torch.inference_mode():
                    for t in scheduler.timesteps:
                        l_in = scheduler.scale_model_input(latents, t)
                        noise_u = unet(l_in, t, encoder_hidden_states=npe_g, added_cond_kwargs={"text_embeds": nppe_g, "time_ids": add_time_ids}, return_dict=False)[0]
                        noise_c = unet(l_in, t, encoder_hidden_states=pe_g, added_cond_kwargs={"text_embeds": ppe_g, "time_ids": add_time_ids}, return_dict=False)[0]
                        noise = noise_u + args.guidance * (noise_c - noise_u)
                        latents = scheduler.step(noise, t, latents, return_dict=False)[0]
                lp = latent_path(j)
                lp.parent.mkdir(parents=True, exist_ok=True)
                tmp = lp.with_suffix(".tmp.npy")
                np.save(tmp, latents.detach().cpu().numpy())
                tmp.replace(lp)
                peak_vram = max(peak_vram, torch.cuda.max_memory_allocated() / 1e9)
                print(f"  [Denoise {idx}/{len(need_denoise)}] #{b['bookOrder']:04d} {b['word']} ({b['styleKey']}) g{s_idx} in {time.time() - t_i:.2f}s (peak VRAM {peak_vram:.2f} GB)", flush=True)
            del unet, encoded
            gc.collect()
            torch.cuda.empty_cache()

        # Stage 3: Ada Lovelace native bfloat16 untiled VAE decode
        t_v = time.time()
        vae = AutoencoderKL.from_pretrained(
            snap,
            subfolder="vae",
            torch_dtype=torch.bfloat16,
            variant="fp16",
            use_safetensors=True,
            local_files_only=True,
        ).to("cuda")
        vae.eval()
        sf = float(vae.config.scaling_factor)
        for j in jobs:
            lp = latent_path(j)
            lat = torch.from_numpy(np.load(lp)).to(device="cuda", dtype=torch.bfloat16)
            with torch.inference_mode():
                img_t = vae.decode(lat / sf, return_dict=False)[0]
            img_t = (img_t / 2.0 + 0.5).clamp(0.0, 1.0)
            arr = (img_t[0].permute(1, 2, 0).float().cpu().numpy() * 255.0).round().astype(np.uint8)
            save_512_webp(Image.fromarray(arr), j["dst"])
            try:
                lp.unlink()
            except OSError:
                pass
        peak_vram = max(peak_vram, torch.cuda.max_memory_allocated() / 1e9)
        print(f"[Stage 3/3] Decoded & saved {len(jobs)} 512x512 WebPs (bf16) in {time.time() - t_v:.1f}s (peak VRAM {peak_vram:.2f} GB)", flush=True)
        del vae
        gc.collect()
        torch.cuda.empty_cache()

    sheets = render_sheets(briefs, args.seeds, words_per_sheet=4)
    total_s = round(time.time() - t0, 1)
    print(
        json.dumps(
            {
                "workDir": str(WORK_DIR),
                "wordsSelected": len(briefs),
                "generatedNow": len(jobs),
                "totalSeconds": total_s,
                "avgSecondsPerImage": round(total_s / max(1, len(jobs)), 2),
                "peakVramGB": round(peak_vram, 2),
                "sheetsWritten": sheets,
            },
            ensure_ascii=False,
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
