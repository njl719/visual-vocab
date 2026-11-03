from __future__ import annotations

import json
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
PRIVATE = ROOT / ".local" / "redbook-2027"
MANIFEST = PRIVATE / "scene-manifest.json"
OUT = PRIVATE / "images"

PALETTES = {
    "concrete_noun": ("#e6f0f6", "#cfe1ec", "#4f819a"),
    "action_verb": ("#e8f1e8", "#d2e5d3", "#5b9278"),
    "attribute": ("#f8f0dc", "#f0dfb4", "#b88735"),
    "abstract": ("#eeeafa", "#ded7f2", "#8176ae"),
    "confusable_or_polysemy": ("#f7eaf0", "#efd4df", "#b56e8c"),
}
INK = "#26384a"
PAPER = "#fbf8f1"
SKIN = "#e9b38e"
BLUE = "#7da6c7"
TEAL = "#73a9a0"
CLAY = "#d77b60"
GOLD = "#e6b95e"
GREEN = "#83a887"

def esc(value: str) -> str:
    return (value.replace("&", "&amp;").replace('"', "&quot;")
            .replace("<", "&lt;").replace(">", "&gt;"))

def person(pose: str, accent: str) -> str:
    head = f'<circle cx="50" cy="16" r="12" fill="{SKIN}" stroke="{INK}" stroke-width="3"/>'
    hair = f'<path d="M38 14 Q39 0 52 3 Q64 4 63 17 Q56 9 47 11 Q42 12 38 14" fill="{INK}"/>'
    torso = f'<path d="M35 34 Q50 26 65 34 L69 67 Q51 77 31 67 Z" fill="{accent}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
    arms = {
        "stand": '<path d="M36 39 L22 63 M64 39 L78 63"/>',
        "walk": '<path d="M36 40 L20 58 M64 40 L80 56"/>',
        "sit": '<path d="M36 40 L22 58 M64 40 L79 58"/>',
        "talk": '<path d="M36 40 L22 60 M64 40 L79 19"/>',
        "think": '<path d="M36 40 L24 59 M64 40 L70 25 L61 20"/>',
        "carry": '<path d="M36 40 L30 53 L45 59 M64 40 L70 53 L55 59"/>',
        "climb": '<path d="M36 40 L18 22 M64 40 L82 20"/>',
        "work": '<path d="M36 40 L20 54 L40 60 M64 40 L78 57"/>',
        "give": '<path d="M36 40 L19 48 L36 57 M64 40 L81 48 L64 57"/>',
        "worry": '<path d="M36 40 L24 22 M64 40 L76 22"/>',
        "nurse": '<path d="M36 40 L23 58 M64 40 L78 58"/>',
        "refuse": '<path d="M36 40 L22 58 M64 40 L83 31 L83 17"/>',
        "sign": '<path d="M36 40 L24 57 M64 40 L78 35 L88 28"/>',
        "run": '<path d="M36 40 L17 31 M64 40 L83 27"/>',
        "judge": '<path d="M36 40 L21 61 M64 40 L79 61"/>',
        "read": '<path d="M36 40 L31 57 L50 62 M64 40 L69 57 L50 62"/>',
        "present": '<path d="M36 40 L20 58 M64 40 L80 17"/>',
        "shoot": '<path d="M36 40 L20 53 L38 55 M64 40 L83 34"/>',
    }.get(pose, '<path d="M36 40 L22 60 M64 40 L78 60"/>')
    if pose == "sit":
        legs = '<path d="M42 68 L40 86 L65 86 L77 96 M58 68 L60 85 L82 85" stroke-width="7"/>'
    elif pose in ("walk", "run", "climb"):
        legs = '<path d="M42 68 L29 88 L16 96 M58 68 L69 84 L86 88" stroke-width="7"/>'
    else:
        legs = '<path d="M42 68 L39 94 M58 68 L62 94" stroke-width="7"/>'
    extra = ""
    if pose == "nurse":
        extra = f'<path d="M38 6 L62 6 L62 13 L38 13 Z" fill="{PAPER}" stroke="{INK}" stroke-width="2"/><path d="M50 5 V13 M45 9 H55" stroke="{CLAY}" stroke-width="2"/>'
    elif pose == "judge":
        extra = f'<path d="M35 34 L50 47 L65 34 L69 68 Q50 80 31 68 Z" fill="#4c5d77" stroke="{INK}" stroke-width="3"/>'
    elif pose == "read":
        extra = f'<path d="M31 56 Q42 49 50 58 Q58 49 69 56 L69 72 Q58 65 50 73 Q42 65 31 72 Z" fill="{PAPER}" stroke="{INK}" stroke-width="2"/>'
    elif pose == "sign":
        extra = f'<path d="M83 24 L92 13" stroke="{INK}" stroke-width="3"/><path d="M88 10 L95 16" stroke="{GOLD}" stroke-width="4"/>'
    elif pose == "carry":
        extra = f'<rect x="37" y="49" width="26" height="23" rx="3" fill="#c99b68" stroke="{INK}" stroke-width="2"/>'
    return (f'<g stroke="{INK}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">'
            f'{head}{hair}{torso}{arms}{legs}{extra}'
            f'<path d="M35 94 L28 98 M62 94 L70 98" stroke-width="5"/></g>')

def building(variant: str, accent: str) -> str:
    if variant in ("bank", "institution", "school"):
        return (f'<path d="M10 34 L50 8 L90 34 Z" fill="{accent}" stroke="{INK}" stroke-width="3"/>'
                f'<rect x="13" y="34" width="74" height="54" rx="2" fill="#f4e9d4" stroke="{INK}" stroke-width="3"/>'
                f'<path d="M25 39 V82 M42 39 V82 M59 39 V82 M76 39 V82" stroke="{INK}" stroke-width="6"/>'
                f'<rect x="44" y="65" width="13" height="23" fill="{BLUE}" stroke="{INK}" stroke-width="2"/>')
    if variant == "factory":
        return (f'<path d="M8 44 L30 29 L30 43 L52 28 L52 43 L92 43 L92 90 L8 90 Z" fill="{accent}" stroke="{INK}" stroke-width="3"/>'
                f'<rect x="64" y="7" width="12" height="38" fill="#b8c5ca" stroke="{INK}" stroke-width="3"/>'
                f'<path d="M69 7 Q57 0 63 -7" stroke="#a7b8bf" stroke-width="5" fill="none"/>'
                f'<path d="M18 57 H32 V70 H18 Z M42 57 H56 V70 H42 Z M67 57 H82 V70 H67 Z" fill="{PAPER}"/>')
    if variant in ("house", "hotel"):
        return (f'<path d="M7 43 L50 8 L93 43" fill="none" stroke="{INK}" stroke-width="7" stroke-linejoin="round"/>'
                f'<rect x="15" y="41" width="70" height="49" rx="3" fill="{accent}" stroke="{INK}" stroke-width="3"/>'
                f'<rect x="25" y="51" width="15" height="15" fill="{PAPER}" stroke="{INK}" stroke-width="2"/>'
                f'<rect x="60" y="51" width="15" height="15" fill="{PAPER}" stroke="{INK}" stroke-width="2"/>'
                f'<rect x="43" y="66" width="15" height="24" fill="#a97859" stroke="{INK}" stroke-width="2"/>')
    return (f'<rect x="10" y="15" width="80" height="75" rx="5" fill="{accent}" stroke="{INK}" stroke-width="3"/>'
            f'<path d="M10 34 H90 M10 58 H90" stroke="{INK}" stroke-width="2" opacity=".55"/>'
            f'<g fill="{PAPER}" stroke="{INK}" stroke-width="2">'
            f'<rect x="20" y="23" width="14" height="10"/><rect x="43" y="23" width="14" height="10"/><rect x="66" y="23" width="14" height="10"/>'
            f'<rect x="20" y="43" width="14" height="10"/><rect x="43" y="43" width="14" height="10"/><rect x="66" y="43" width="14" height="10"/>'
            f'<rect x="39" y="67" width="22" height="23"/></g>')

def plant(variant: str, accent: str) -> str:
    if variant in ("flower", "real-flower", "plastic-flower"):
        petals = "".join(f'<ellipse cx="{50+27*__import__("math").cos(i*0.785):.1f}" cy="{30+27*__import__("math").sin(i*0.785):.1f}" rx="12" ry="18" fill="{GOLD if variant=="plastic-flower" else accent}" stroke="{INK}" stroke-width="2" transform="rotate({i*45} {50+27*__import__("math").cos(i*0.785):.1f} {30+27*__import__("math").sin(i*0.785):.1f})"/>' for i in range(8))
        return f'<path d="M50 49 Q42 69 50 92 M50 70 Q25 60 22 77 Q40 83 50 70 M50 80 Q74 61 82 78 Q65 91 50 80" fill="{GREEN}" stroke="{INK}" stroke-width="3"/>{petals}<circle cx="50" cy="30" r="13" fill="{GOLD}" stroke="{INK}" stroke-width="2"/>'
    if variant == "sprout":
        return f'<path d="M50 92 Q48 54 50 34" stroke="{INK}" stroke-width="5" fill="none"/><path d="M50 60 Q20 25 15 52 Q30 72 50 60 M50 48 Q72 12 88 35 Q80 58 50 48" fill="{GREEN}" stroke="{INK}" stroke-width="3"/><path d="M25 92 H75 L68 100 H32 Z" fill="#c58e62" stroke="{INK}" stroke-width="2"/>'
    if variant in ("fruit", "fruit-tree", "tree"):
        fruits = ""
        if variant in ("fruit", "fruit-tree"):
            fruits = "".join(f'<circle cx="{x}" cy="{y}" r="7" fill="{CLAY if (x+y)%2 else GOLD}" stroke="{INK}" stroke-width="1.5"/>' for x,y in [(28,35),(60,27),(75,47),(42,55),(68,65),(20,62)])
        return f'<path d="M50 94 L50 52" stroke="#916a4b" stroke-width="12"/><circle cx="50" cy="34" r="34" fill="{GREEN}" stroke="{INK}" stroke-width="3"/><circle cx="25" cy="47" r="20" fill="#9dbb8c" stroke="{INK}" stroke-width="2"/><circle cx="73" cy="48" r="20" fill="#9dbb8c" stroke="{INK}" stroke-width="2"/>{fruits}'
    return f'<path d="M50 88 L50 48" stroke="#916a4b" stroke-width="9"/><circle cx="50" cy="34" r="31" fill="{GREEN}" stroke="{INK}" stroke-width="3"/><path d="M50 90 L35 99 H65 Z" fill="#b98a65"/>'

def paper(variant: str, accent: str) -> str:
    if variant == "book":
        return f'<path d="M8 23 Q31 10 50 25 Q69 10 92 23 V85 Q69 72 50 87 Q31 72 8 85 Z" fill="{PAPER}" stroke="{INK}" stroke-width="3"/><path d="M50 25 V87 M18 39 Q32 32 42 40 M18 52 Q32 45 42 53 M58 40 Q70 32 83 39 M58 53 Q70 45 83 52" stroke="{accent}" stroke-width="3" fill="none"/>'
    if variant == "envelope":
        return f'<rect x="8" y="23" width="84" height="57" rx="6" fill="{PAPER}" stroke="{INK}" stroke-width="3"/><path d="M10 27 L50 58 L90 27" fill="none" stroke="{accent}" stroke-width="4"/>'
    if variant == "newspaper":
        return f'<path d="M13 12 H88 V88 H13 Q6 88 6 80 V20 Q6 12 13 12" fill="{PAPER}" stroke="{INK}" stroke-width="3"/><rect x="20" y="21" width="60" height="14" fill="{accent}"/><path d="M20 44 H45 M20 54 H45 M20 64 H45 M54 44 H80 M54 54 H80 M54 64 H80" stroke="{INK}" stroke-width="3"/>'
    if variant in ("receipt", "ticket", "stamp"):
        return f'<path d="M25 8 H76 V92 H25 L19 84 L25 76 L19 68 L25 60 L19 52 L25 44 L19 36 L25 28 Z" fill="{PAPER}" stroke="{INK}" stroke-width="3"/><path d="M35 28 H67 M35 42 H67 M35 56 H62 M35 70 H65" stroke="{accent}" stroke-width="3"/>'
    return f'<path d="M18 7 H68 L86 25 V92 H18 Z" fill="{PAPER}" stroke="{INK}" stroke-width="3"/><path d="M68 7 V26 H86 M31 42 H73 M31 55 H73 M31 68 H65" stroke="{accent}" stroke-width="3" fill="none"/>'

def box(variant: str, accent: str) -> str:
    if variant == "gift":
        return f'<rect x="14" y="37" width="72" height="55" rx="4" fill="{accent}" stroke="{INK}" stroke-width="3"/><path d="M50 37 V92 M14 53 H86" stroke="{PAPER}" stroke-width="8"/><path d="M50 37 Q22 28 30 13 Q43 8 50 37 Q57 8 72 13 Q80 28 50 37" fill="{GOLD}" stroke="{INK}" stroke-width="2"/>'
    if variant == "suitcase":
        return f'<rect x="12" y="27" width="76" height="64" rx="9" fill="{accent}" stroke="{INK}" stroke-width="3"/><path d="M35 27 V15 Q50 5 65 15 V27" fill="none" stroke="{INK}" stroke-width="5"/><path d="M50 28 V90" stroke="{PAPER}" stroke-width="3"/>'
    if variant == "container":
        return f'<rect x="6" y="20" width="88" height="70" rx="3" fill="{accent}" stroke="{INK}" stroke-width="3"/><path d="M17 22 V88 M30 22 V88 M43 22 V88 M56 22 V88 M69 22 V88 M82 22 V88" stroke="{INK}" stroke-width="2" opacity=".45"/>'
    return f'<path d="M8 27 L50 7 L92 27 V88 H8 Z" fill="{accent}" stroke="{INK}" stroke-width="3"/><path d="M8 27 L50 48 L92 27 M50 48 V88" stroke="{INK}" stroke-width="3" fill="none"/>'

def animal(variant: str, accent: str) -> str:
    if variant == "bear":
        return f'<circle cx="26" cy="25" r="12" fill="#986b53" stroke="{INK}" stroke-width="3"/><circle cx="74" cy="25" r="12" fill="#986b53" stroke="{INK}" stroke-width="3"/><ellipse cx="50" cy="55" rx="37" ry="34" fill="#986b53" stroke="{INK}" stroke-width="3"/><ellipse cx="50" cy="62" rx="21" ry="17" fill="#d9b48f"/><circle cx="40" cy="48" r="3" fill="{INK}"/><circle cx="60" cy="48" r="3" fill="{INK}"/>'
    if variant == "fox":
        return f'<path d="M18 66 Q8 42 20 26 Q40 12 58 32 Q80 26 90 52 Q88 82 60 88 H34 Q17 84 18 66" fill="#d77b60" stroke="{INK}" stroke-width="3"/><path d="M22 30 L12 8 L39 22 M61 22 L88 8 L82 36" fill="#d77b60" stroke="{INK}" stroke-width="3"/><path d="M39 58 Q50 48 62 58 L50 72 Z" fill="{PAPER}"/><circle cx="39" cy="48" r="3" fill="{INK}"/><circle cx="65" cy="48" r="3" fill="{INK}"/>'
    if variant == "chameleon":
        return f'<path d="M18 60 Q22 30 54 38 Q80 40 77 60 Q75 78 52 76 Q31 75 31 59 Q31 49 43 50 Q54 51 51 61" fill="{GREEN}" stroke="{INK}" stroke-width="4"/><circle cx="67" cy="43" r="12" fill="{GREEN}" stroke="{INK}" stroke-width="3"/><circle cx="71" cy="40" r="3" fill="{INK}"/><path d="M24 67 L12 84 M60 72 L68 90" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
    if variant == "cat":
        return f'<path d="M20 40 L18 12 L39 26 Q50 20 61 26 L82 12 L80 43 Q90 70 65 86 H35 Q10 70 20 40" fill="#9caeb8" stroke="{INK}" stroke-width="3"/><circle cx="39" cy="53" r="3" fill="{INK}"/><circle cx="61" cy="53" r="3" fill="{INK}"/><path d="M45 65 Q50 70 55 65 M20 63 L4 60 M80 63 L96 60" stroke="{INK}" stroke-width="2" fill="none"/>'
    return f'<ellipse cx="49" cy="61" rx="34" ry="22" fill="#d5a06f" stroke="{INK}" stroke-width="3"/><circle cx="74" cy="43" r="18" fill="#d5a06f" stroke="{INK}" stroke-width="3"/><path d="M62 29 L63 13 L76 27 M82 29 L92 16 L92 37" fill="#d5a06f" stroke="{INK}" stroke-width="3"/><path d="M25 72 L21 94 M47 76 L45 94 M68 70 L72 92" stroke="{INK}" stroke-width="5" stroke-linecap="round"/><path d="M17 57 Q0 42 10 31" stroke="{INK}" stroke-width="5" fill="none"/><circle cx="80" cy="42" r="3" fill="{INK}"/>'

def vehicle(variant: str, accent: str) -> str:
    if variant == "train":
        return (f'<path d="M9 27 Q9 15 22 15 H70 Q86 15 86 31 V71 H9 Z" fill="{accent}" stroke="{INK}" stroke-width="3"/>'
                f'<rect x="20" y="26" width="18" height="18" fill="{PAPER}" stroke="{INK}" stroke-width="2"/><rect x="46" y="26" width="18" height="18" fill="{PAPER}" stroke="{INK}" stroke-width="2"/>'
                f'<path d="M13 57 H82 M18 71 V82 M74 71 V82" stroke="{INK}" stroke-width="4"/><circle cx="27" cy="82" r="8" fill="{INK}"/><circle cx="68" cy="82" r="8" fill="{INK}"/>'
                f'<path d="M70 15 V5 H82 V20" stroke="{INK}" stroke-width="4" fill="none"/>')
    if variant == "ship":
        return f'<path d="M5 65 H95 L80 91 H22 Z" fill="#6e8294" stroke="{INK}" stroke-width="3"/><rect x="18" y="34" width="23" height="29" fill="{CLAY}" stroke="{INK}" stroke-width="2"/><rect x="43" y="28" width="24" height="35" fill="{GOLD}" stroke="{INK}" stroke-width="2"/><rect x="69" y="39" width="18" height="24" fill="{TEAL}" stroke="{INK}" stroke-width="2"/><path d="M50 27 V10 H72" stroke="{INK}" stroke-width="3" fill="none"/>'
    if variant == "bicycle":
        return f'<circle cx="22" cy="72" r="20" fill="none" stroke="{INK}" stroke-width="4"/><circle cx="80" cy="72" r="20" fill="none" stroke="{INK}" stroke-width="4"/><path d="M22 72 L43 37 L58 72 L80 72 L56 43 L39 43 M43 37 L34 37 M56 43 L68 31" stroke="{accent}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'
    if variant == "crane":
        return f'<path d="M15 92 V18 H85 M15 25 H88 M72 25 V70 M72 70 Q72 86 84 80" stroke="{INK}" stroke-width="6" fill="none"/><path d="M15 18 L40 7 H85" stroke="{accent}" stroke-width="7"/><rect x="65" y="75" width="22" height="17" fill="{GOLD}" stroke="{INK}" stroke-width="2"/>'
    return f'<path d="M10 65 L18 42 Q24 31 42 31 H72 Q84 35 90 58 L94 72 H6 Z" fill="{accent}" stroke="{INK}" stroke-width="3"/><path d="M28 42 H67 L78 58 H20 Z" fill="#dce9ee" stroke="{INK}" stroke-width="2"/><circle cx="27" cy="73" r="10" fill="{INK}"/><circle cx="75" cy="73" r="10" fill="{INK}"/>'

def instrument(variant: str, accent: str) -> str:
    if variant == "phone":
        return f'<rect x="27" y="5" width="46" height="90" rx="9" fill="{INK}"/><rect x="32" y="14" width="36" height="67" rx="4" fill="#d9e9ee"/><circle cx="50" cy="88" r="3" fill="{GOLD}"/>'
    if variant == "microscope":
        return f'<path d="M35 13 L55 8 L67 35 L55 42 Z M59 38 Q77 50 68 70 L46 78 M40 70 H82 M24 88 H88" fill="{accent}" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/><circle cx="43" cy="82" r="7" fill="{GOLD}" stroke="{INK}" stroke-width="2"/>'
    if variant == "syringe":
        return f'<g transform="rotate(-35 50 50)"><rect x="30" y="22" width="42" height="53" rx="5" fill="{PAPER}" stroke="{INK}" stroke-width="3"/><path d="M38 35 H64 M38 45 H64 M38 55 H64" stroke="{accent}" stroke-width="3"/><path d="M51 7 V22 M44 7 H58 M51 75 V94" stroke="{INK}" stroke-width="4"/></g>'
    if variant == "beaker":
        return f'<path d="M30 10 H70 M38 10 V42 L18 87 Q15 94 27 94 H73 Q85 94 82 87 L62 42 V10" fill="#d7edf0" stroke="{INK}" stroke-width="3"/><path d="M26 72 Q50 62 76 72 L82 89 H18 Z" fill="{TEAL}" opacity=".85"/><path d="M38 10 H62" stroke="{INK}" stroke-width="4"/>'
    if variant == "clock":
        return f'<circle cx="50" cy="50" r="42" fill="{PAPER}" stroke="{INK}" stroke-width="5"/><path d="M50 17 V50 L72 63" stroke="{accent}" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="50" r="4" fill="{INK}"/>'
    if variant == "speaker":
        return f'<rect x="20" y="10" width="60" height="80" rx="8" fill="{accent}" stroke="{INK}" stroke-width="3"/><circle cx="50" cy="39" r="17" fill="#dce6e9" stroke="{INK}" stroke-width="3"/><circle cx="50" cy="72" r="9" fill="#dce6e9" stroke="{INK}" stroke-width="3"/><path d="M86 31 Q100 50 86 69 M93 22 Q113 50 93 78" fill="none" stroke="{GOLD}" stroke-width="3"/>'
    if variant == "battery":
        return f'<rect x="16" y="26" width="68" height="52" rx="7" fill="{PAPER}" stroke="{INK}" stroke-width="4"/><rect x="84" y="42" width="9" height="20" rx="2" fill="{INK}"/><path d="M50 34 L39 54 H52 L45 71 L66 47 H53 L60 34 Z" fill="{GOLD}"/>'
    if variant == "thermometer":
        return f'<rect x="42" y="10" width="16" height="66" rx="8" fill="{PAPER}" stroke="{INK}" stroke-width="3"/><circle cx="50" cy="79" r="17" fill="{CLAY}" stroke="{INK}" stroke-width="3"/><path d="M50 28 V77" stroke="{CLAY}" stroke-width="7"/><path d="M62 28 H72 M62 44 H69 M62 60 H72" stroke="{INK}" stroke-width="2"/>'
    if variant == "piano":
        return f'<path d="M8 35 H92 V88 H8 Z" fill="{INK}" stroke="{INK}" stroke-width="3"/><path d="M12 39 H88 V85 H12 Z" fill="{PAPER}"/><path d="M26 39 V65 M42 39 V65 M58 39 V65 M74 39 V65" stroke="{INK}" stroke-width="3"/><path d="M20 39 V58 H31 V39 M36 39 V58 H47 V39 M52 39 V58 H63 V39 M68 39 V58 H79 V39" fill="{INK}"/>'
    if variant == "projector":
        return f'<rect x="15" y="35" width="68" height="43" rx="8" fill="{accent}" stroke="{INK}" stroke-width="3"/><circle cx="73" cy="55" r="12" fill="#dce8ec" stroke="{INK}" stroke-width="3"/><path d="M25 35 L33 20 H58 L67 35 M33 78 L26 91 M70 78 L77 91" stroke="{INK}" stroke-width="4" fill="none"/>'
    return f'<circle cx="42" cy="45" r="28" fill="none" stroke="{INK}" stroke-width="7"/><path d="M62 65 L91 94" stroke="{INK}" stroke-width="10" stroke-linecap="round"/><circle cx="42" cy="45" r="15" fill="#dce9ef" opacity=".8"/>'

def prop(name: str, a: str) -> str:
    # Every prop is original vector artwork; no third-party image files are embedded.
    if name == "skeleton":
        return (f'<circle cx="50" cy="15" r="11" fill="{PAPER}" stroke="{INK}" stroke-width="3"/>'
                f'<circle cx="46" cy="13" r="2" fill="{INK}"/><circle cx="54" cy="13" r="2" fill="{INK}"/>'
                f'<path d="M50 27 V66 M50 33 Q31 23 24 38 M50 33 Q69 23 76 38 M50 42 Q31 34 25 50 M50 42 Q69 34 75 50 M50 51 Q34 45 30 61 M50 51 Q66 45 70 61 M39 68 Q50 78 61 68 M40 71 L29 91 M60 71 L71 91 M50 27 L36 40 L25 56 M50 27 L64 40 L75 56" fill="none" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
                f'<path d="M29 91 L23 96 M71 91 L77 96" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>')
    if name == "embrace":
        return (f'<circle cx="32" cy="20" r="11" fill="{SKIN}" stroke="{INK}" stroke-width="3"/><circle cx="68" cy="20" r="11" fill="{SKIN}" stroke="{INK}" stroke-width="3"/>'
                f'<path d="M18 40 Q32 30 45 42 L50 67 Q34 78 17 66 Z M82 40 Q68 30 55 42 L50 67 Q66 78 83 66 Z" fill="{a}" stroke="{INK}" stroke-width="3"/>'
                f'<path d="M22 47 Q39 67 51 54 Q62 43 78 48 M24 58 Q42 79 58 61 Q67 52 76 57" fill="none" stroke="{SKIN}" stroke-width="7" stroke-linecap="round"/>'
                f'<path d="M30 70 L27 94 M70 70 L73 94" stroke="{INK}" stroke-width="5" stroke-linecap="round"/>')
    if name == "embed":
        return (f'<rect x="8" y="12" width="84" height="76" rx="8" fill="{a}" fill-opacity=".22" stroke="{INK}" stroke-width="4"/>'
                f'<rect x="20" y="24" width="60" height="52" rx="5" fill="{PAPER}" stroke="{INK}" stroke-width="2" stroke-dasharray="5 4"/>'
                f'<path d="M50 5 V28 M42 20 L50 28 L58 20 M50 95 V72 M42 80 L50 72 L58 80" fill="none" stroke="{CLAY}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
                f'<circle cx="50" cy="50" r="12" fill="{GOLD}" stroke="{INK}" stroke-width="3"/>')
    if name == "embryo":
        return (f'<ellipse cx="50" cy="51" rx="39" ry="43" fill="#dcebef" fill-opacity=".8" stroke="{INK}" stroke-width="3"/>'
                f'<path d="M55 26 Q72 31 69 49 Q67 61 55 64 Q43 66 39 55 Q34 42 46 38 Q54 35 59 42 Q63 49 56 54" fill="none" stroke="{CLAY}" stroke-width="9" stroke-linecap="round"/>'
                f'<circle cx="60" cy="31" r="7" fill="{SKIN}" stroke="{INK}" stroke-width="2"/>'
                f'<path d="M43 64 Q32 73 37 82 M57 63 Q70 70 66 81" fill="none" stroke="{CLAY}" stroke-width="5" stroke-linecap="round"/>')
    if name == "calendar":
        return (f'<rect x="12" y="15" width="76" height="74" rx="7" fill="{PAPER}" stroke="{INK}" stroke-width="3"/>'
                f'<rect x="12" y="15" width="76" height="19" rx="6" fill="{a}" stroke="{INK}" stroke-width="3"/>'
                f'<path d="M30 9 V23 M70 9 V23" stroke="{INK}" stroke-width="5" stroke-linecap="round"/>'
                f'<path d="M25 46 H75 M25 60 H75 M25 74 H75 M40 40 V81 M56 40 V81" stroke="{INK}" stroke-width="1.8" opacity=".45"/>'
                f'<rect x="58" y="59" width="16" height="16" rx="3" fill="{GOLD}" stroke="{INK}" stroke-width="2"/>')
    if name == "face":
        return (f'<path d="M22 38 Q18 9 50 8 Q82 9 78 38 L73 68 Q66 91 50 92 Q34 91 27 68 Z" fill="{SKIN}" stroke="{INK}" stroke-width="3"/>'
                f'<path d="M22 39 Q19 9 50 8 Q80 8 78 38 Q69 23 55 25 Q38 18 22 39" fill="{a}" stroke="{INK}" stroke-width="3"/>'
                f'<ellipse cx="38" cy="47" rx="3.5" ry="4" fill="{INK}"/><ellipse cx="62" cy="47" rx="3.5" ry="4" fill="{INK}"/>'
                f'<path d="M50 49 L46 64 L53 65 M39 76 Q50 83 62 75" fill="none" stroke="{INK}" stroke-width="2.8" stroke-linecap="round"/>')
    if name == "diamond":
        return (f'<path d="M50 5 L91 35 L50 94 L9 35 Z" fill="{a}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
                f'<path d="M9 35 H91 M28 35 L50 94 L72 35 M28 35 L39 8 H61 L72 35 M39 8 L50 35 L61 8" fill="none" stroke="{PAPER}" stroke-width="3" opacity=".9"/>')
    if name == "dice":
        return (f'<path d="M15 28 L58 10 L88 26 L45 45 Z" fill="{a}" stroke="{INK}" stroke-width="3"/>'
                f'<path d="M15 28 V73 L45 91 V45 Z" fill="{PAPER}" stroke="{INK}" stroke-width="3"/>'
                f'<path d="M45 45 L88 26 V71 L45 91 Z" fill="{GOLD}" stroke="{INK}" stroke-width="3"/>'
                f'<circle cx="30" cy="42" r="3.5" fill="{INK}"/><circle cx="30" cy="62" r="3.5" fill="{INK}"/>'
                f'<circle cx="58" cy="54" r="3.5" fill="{INK}"/><circle cx="75" cy="44" r="3.5" fill="{INK}"/><circle cx="75" cy="65" r="3.5" fill="{INK}"/>')
    if name == "dna":
        return (f'<path d="M26 7 C78 24 22 43 74 60 C96 74 36 88 26 96 M74 7 C22 24 78 43 26 60 C4 74 64 88 74 96" fill="none" stroke="{a}" stroke-width="6" stroke-linecap="round"/>'
                f'<path d="M35 16 L65 16 M28 31 L72 31 M34 47 L66 47 M28 63 L72 63 M36 79 L64 79" stroke="{INK}" stroke-width="3" stroke-linecap="round"/>')
    if name == "question":
        return (f'<path d="M29 31 Q29 9 51 9 Q76 9 76 31 Q76 44 59 54 Q50 60 50 70" fill="none" stroke="{a}" stroke-width="11" stroke-linecap="round"/>'
                f'<path d="M29 31 Q29 9 51 9 Q76 9 76 31 Q76 44 59 54 Q50 60 50 70" fill="none" stroke="{INK}" stroke-width="3" stroke-linecap="round"/>'
                f'<circle cx="50" cy="87" r="5" fill="{GOLD}" stroke="{INK}" stroke-width="2"/>')
    if name == "mirror":
        return (f'<rect x="14" y="7" width="72" height="86" rx="12" fill="#d9edf2" stroke="{INK}" stroke-width="4"/>'
                f'<path d="M25 75 Q30 40 56 24 Q73 15 76 18 M25 75 L76 18" fill="none" stroke="{PAPER}" stroke-width="6" stroke-linecap="round" opacity=".95"/>'
                f'<path d="M31 84 H69" stroke="{CLAY}" stroke-width="5" stroke-linecap="round"/>')
    if name == "lever":
        return (f'<path d="M12 40 L88 58" stroke="{a}" stroke-width="9" stroke-linecap="round"/>'
                f'<path d="M50 49 L34 83 H66 Z" fill="{GOLD}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
                f'<rect x="7" y="23" width="22" height="18" rx="3" fill="{PAPER}" stroke="{INK}" stroke-width="3"/>'
                f'<rect x="72" y="58" width="21" height="24" rx="3" fill="{a}" stroke="{INK}" stroke-width="3"/>')
    if name == "parallel":
        return (f'<path d="M12 32 H88 M12 68 H88" stroke="{a}" stroke-width="8" stroke-linecap="round"/>'
                f'<path d="M20 20 L12 32 L20 44 M80 56 L88 68 L80 80" fill="none" stroke="{INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
                f'<path d="M12 50 H88" stroke="{INK}" stroke-width="2" stroke-dasharray="4 6" opacity=".35"/>')
    if name == "rail":
        return (f'<path d="M13 94 L39 8 M87 94 L61 8" stroke="{INK}" stroke-width="7" stroke-linecap="round"/>'
                f'<path d="M13 94 L39 8 M87 94 L61 8" stroke="{a}" stroke-width="3" stroke-linecap="round"/>'
                f'<path d="M20 75 L80 75 M24 58 L76 58 M29 41 L71 41 M34 24 L66 24" stroke="{CLAY}" stroke-width="6" stroke-linecap="round"/>')
    if name == "patch":
        return (f'<path d="M18 18 H82 V82 H18 Z" fill="{a}" stroke="{INK}" stroke-width="4"/>'
                f'<path d="M25 25 H75 V75 H25 Z" fill="none" stroke="{PAPER}" stroke-width="3" stroke-dasharray="5 4"/>'
                f'<path d="M31 31 L69 69 M69 31 L31 69" stroke="{INK}" stroke-width="2" opacity=".35"/>')
    if name == "eye":
        return (f'<path d="M5 50 Q50 -1 95 50 Q50 101 5 50 Z" fill="{PAPER}" stroke="{INK}" stroke-width="4"/>'
                f'<circle cx="50" cy="50" r="22" fill="{a}" stroke="{INK}" stroke-width="3"/>'
                f'<circle cx="50" cy="50" r="10" fill="{INK}"/><circle cx="58" cy="41" r="5" fill="{PAPER}"/>')
    if name == "percent":
        return (f'<circle cx="27" cy="24" r="12" fill="{a}" stroke="{INK}" stroke-width="3"/>'
                f'<circle cx="73" cy="76" r="12" fill="{a}" stroke="{INK}" stroke-width="3"/>'
                f'<path d="M25 82 L75 18" stroke="{INK}" stroke-width="10" stroke-linecap="round"/>'
                f'<path d="M25 82 L75 18" stroke="{PAPER}" stroke-width="3" stroke-linecap="round"/>')
    if name == "hourglass":
        return (f'<path d="M24 8 H76 M24 92 H76 M29 10 Q29 35 50 50 Q71 65 71 90 M71 10 Q71 35 50 50 Q29 65 29 90" fill="none" stroke="{INK}" stroke-width="5" stroke-linecap="round"/>'
                f'<path d="M35 18 Q36 34 50 44 Q64 34 65 18 Z M35 82 Q36 66 50 56 Q64 66 65 82 Z" fill="{GOLD}" stroke="{a}" stroke-width="2"/>')
    if name == "memorial":
        return (f'<rect x="25" y="29" width="50" height="62" rx="4" fill="{a}" stroke="{INK}" stroke-width="3"/>'
                f'<path d="M18 91 H82 M31 22 H69 M50 6 Q62 20 50 28 Q38 20 50 6" fill="none" stroke="{INK}" stroke-width="3"/>'
                f'<path d="M50 42 V74 M34 58 H66" stroke="{PAPER}" stroke-width="5" stroke-linecap="round"/>'
                f'<path d="M13 82 Q25 62 37 82 M63 82 Q75 62 87 82" fill="none" stroke="{GREEN}" stroke-width="4"/>')
    if name == "speech":
        return (f'<path d="M10 14 Q10 7 19 7 H81 Q90 7 90 16 V66 Q90 75 81 75 H48 L29 93 V75 H19 Q10 75 10 66 Z" fill="{PAPER}" stroke="{INK}" stroke-width="3"/>'
                f'<path d="M27 31 H73 M27 44 H67 M27 57 H56" stroke="{a}" stroke-width="5" stroke-linecap="round"/>')
    if name == "zigzag":
        return (f'<path d="M7 70 L28 20 L47 68 L67 18 L93 69" fill="none" stroke="{a}" stroke-width="10" stroke-linejoin="miter" stroke-linecap="round"/>'
                f'<path d="M7 70 L28 20 L47 68 L67 18 L93 69" fill="none" stroke="{INK}" stroke-width="2.5" stroke-linejoin="miter"/>')
    if name == "camera":
        return (f'<rect x="9" y="24" width="82" height="58" rx="9" fill="{a}" stroke="{INK}" stroke-width="4"/>'
                f'<path d="M27 24 L35 12 H61 L69 24" fill="{PAPER}" stroke="{INK}" stroke-width="3"/>'
                f'<circle cx="51" cy="53" r="20" fill="{PAPER}" stroke="{INK}" stroke-width="4"/><circle cx="51" cy="53" r="10" fill="{a}" stroke="{INK}" stroke-width="2"/>'
                f'<circle cx="79" cy="34" r="4" fill="{GOLD}"/>')
    if name == "knitting":
        return (f'<circle cx="43" cy="57" r="29" fill="{a}" stroke="{INK}" stroke-width="3"/>'
                f'<path d="M19 45 Q42 25 66 46 M17 60 Q43 39 69 62 M24 76 Q44 57 61 77" fill="none" stroke="{PAPER}" stroke-width="3"/>'
                f'<path d="M59 13 L94 87 M73 10 L37 87" stroke="{INK}" stroke-width="4" stroke-linecap="round"/><path d="M59 13 L94 87 M73 10 L37 87" stroke="{GOLD}" stroke-width="1.5" stroke-linecap="round"/>')
    if name == "alien":
        return (f'<path d="M50 8 Q15 13 17 53 Q19 89 50 92 Q81 89 83 53 Q85 13 50 8 Z" fill="{a}" stroke="{INK}" stroke-width="3"/>'
                f'<path d="M34 10 Q25 -3 20 8 M66 10 Q75 -3 80 8" fill="none" stroke="{INK}" stroke-width="3"/>'
                f'<ellipse cx="36" cy="46" rx="9" ry="14" fill="{PAPER}" stroke="{INK}" stroke-width="2"/><ellipse cx="64" cy="46" rx="9" ry="14" fill="{PAPER}" stroke="{INK}" stroke-width="2"/>'
                f'<path d="M39 72 Q50 78 61 72" fill="none" stroke="{INK}" stroke-width="3" stroke-linecap="round"/>')
    if name == "bell":
        return (f'<path d="M20 70 Q27 58 27 42 Q27 18 50 18 Q73 18 73 42 Q73 58 80 70 Z" fill="{a}" stroke="{INK}" stroke-width="3"/>'
                f'<path d="M14 73 H86 M43 84 Q50 94 57 84" fill="none" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
                f'<path d="M12 35 Q4 46 12 57 M88 35 Q96 46 88 57" fill="none" stroke="{GOLD}" stroke-width="3" stroke-linecap="round"/>')
    if name == "vase":
        return f'<path d="M39 8 H61 L58 28 Q56 37 72 56 Q85 78 69 92 Q50 103 31 92 Q15 78 28 56 Q44 37 42 28 Z" fill="{a}" stroke="{INK}" stroke-width="3"/><path d="M39 15 H61 M31 70 Q50 78 69 70" stroke="{PAPER}" stroke-width="4" fill="none"/>'
    if name == "case":
        return f'<rect x="8" y="17" width="84" height="67" rx="6" fill="#d8e9ed" fill-opacity=".55" stroke="{INK}" stroke-width="3"/><path d="M8 73 H92 V90 H8 Z" fill="{a}" stroke="{INK}" stroke-width="3"/><path d="M18 23 V70 M82 23 V70" stroke="#fff" stroke-width="3" opacity=".8"/>'
    if name == "microbes":
        return "".join(f'<g transform="translate({x} {y}) rotate({r})"><ellipse cx="0" cy="0" rx="19" ry="12" fill="{a}" stroke="{INK}" stroke-width="2"/><path d="M-23 -2 L-31 -7 M-19 10 L-26 18 M0 -13 V-22 M18 -7 L26 -14 M19 9 L27 16" stroke="{INK}" stroke-width="2"/><circle cx="-4" cy="-2" r="3" fill="{PAPER}"/><circle cx="6" cy="3" r="2" fill="{PAPER}"/></g>' for x,y,r in [(25,35,-20),(65,25,25),(52,72,-10)])
    if name == "balloon":
        return f'<path d="M50 70 Q43 82 55 94" stroke="{INK}" stroke-width="2" fill="none"/><path d="M50 8 C15 8 13 46 50 72 C87 46 85 8 50 8 Z" fill="{CLAY}" stroke="{INK}" stroke-width="3"/><path d="M43 71 L57 71 L50 79 Z" fill="{INK}"/><ellipse cx="36" cy="26" rx="7" ry="13" fill="#fff" opacity=".4"/>'
    if name == "fence":
        return f'<path d="M5 32 H95 M5 67 H95" stroke="{INK}" stroke-width="6"/>' + "".join(f'<path d="M{x} 15 L{x+8} 25 V88 H{x-8} V25 Z" fill="{a}" stroke="{INK}" stroke-width="2"/>' for x in range(12,96,20))
    if name == "atom":
        return f'<ellipse cx="50" cy="50" rx="43" ry="17" fill="none" stroke="{a}" stroke-width="4" transform="rotate(35 50 50)"/><ellipse cx="50" cy="50" rx="43" ry="17" fill="none" stroke="{TEAL}" stroke-width="4" transform="rotate(-35 50 50)"/><ellipse cx="50" cy="50" rx="43" ry="17" fill="none" stroke="{GOLD}" stroke-width="4"/><circle cx="50" cy="50" r="9" fill="{CLAY}" stroke="{INK}" stroke-width="2"/>'
    if name == "arch":
        return f'<path d="M12 92 V52 A38 38 0 0 1 88 52 V92" fill="none" stroke="{a}" stroke-width="15"/><path d="M12 92 H88" stroke="{INK}" stroke-width="5"/><circle cx="18" cy="45" r="7" fill="{GOLD}"/><circle cx="82" cy="45" r="7" fill="{CLAY}"/>'
    if name == "cloud":
        return f'<path d="M18 62 Q3 57 10 39 Q15 25 32 30 Q39 5 62 17 Q75 22 75 38 Q96 35 94 56 Q93 70 77 72 H24 Z" fill="#f2f5f5" stroke="{INK}" stroke-width="3"/><path d="M29 77 L23 89 M51 77 L45 91 M73 77 L67 89" stroke="{BLUE}" stroke-width="5" stroke-linecap="round"/>'
    if name == "sun":
        return f'<circle cx="50" cy="50" r="24" fill="{GOLD}" stroke="{INK}" stroke-width="3"/>' + "".join(f'<path d="M50 4 V17 M50 83 V96 M4 50 H17 M83 50 H96 M17 17 L26 26 M74 74 L83 83 M83 17 L74 26 M26 74 L17 83" stroke="{GOLD}" stroke-width="5" stroke-linecap="round"/>' for _ in range(1))
    if name == "desk":
        return f'<path d="M7 35 H93 V48 H7 Z" fill="{a}" stroke="{INK}" stroke-width="3"/><path d="M17 48 V91 M83 48 V91" stroke="{INK}" stroke-width="6"/><path d="M26 35 V21 H70 V35" stroke="{INK}" stroke-width="3" fill="none"/>'
    if name == "chair":
        return f'<path d="M24 12 V58 H82 V37 H70 V47 H38 V12 Z" fill="{a}" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/><path d="M32 58 V91 M76 58 V91" stroke="{INK}" stroke-width="6"/>'
    if name == "laptop":
        return f'<path d="M23 14 H77 V67 H23 Z" fill="#b8d2df" stroke="{INK}" stroke-width="4"/><path d="M12 72 H88 L79 87 H21 Z" fill="{a}" stroke="{INK}" stroke-width="3"/><circle cx="50" cy="40" r="10" fill="{PAPER}" opacity=".8"/>'
    if name == "toolbox":
        return f'<rect x="9" y="35" width="82" height="55" rx="7" fill="{a}" stroke="{INK}" stroke-width="4"/><path d="M34 35 V20 H66 V35 M9 55 H91" stroke="{INK}" stroke-width="4" fill="none"/><path d="M48 56 L39 72 L52 70 L61 53" stroke="{GOLD}" stroke-width="5" fill="none"/>'
    if name == "toast":
        return (f'<path d="M28 12 Q20 12 20 23 V77 Q20 88 31 88 H69 Q80 88 80 77 V23 Q80 12 68 12 Z" fill="#d39a4d" stroke="{INK}" stroke-width="4"/>'
                f'<path d="M35 22 H65 Q72 22 72 30 V70 Q72 78 64 78 H36 Q28 78 28 70 V30 Q28 22 35 22 Z" fill="#f5d99c" stroke="#b77a36" stroke-width="2"/>'
                f'<path d="M38 37 L45 33 M55 48 L63 44 M37 62 L43 59" stroke="#c58a42" stroke-width="3" stroke-linecap="round"/>')
    if name == "chips":
        return (f'<path d="M15 68 Q50 85 85 68 L77 88 H23 Z" fill="#b8c8d7" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>'
                f'<path d="M18 57 Q26 35 46 41 Q55 44 61 58 Q41 66 18 57 Z" fill="#f0c66e" stroke="#b87931" stroke-width="3"/>'
                f'<path d="M39 43 Q47 23 67 30 Q77 34 82 49 Q61 57 39 43 Z" fill="#e9b85b" stroke="#b87931" stroke-width="3"/>'
                f'<path d="M30 64 Q39 47 57 51 Q68 55 72 66 Q52 73 30 64 Z" fill="#f6d786" stroke="#b87931" stroke-width="3"/>')
    if name == "toaster":
        return (f'<rect x="10" y="34" width="80" height="48" rx="11" fill="{a}" stroke="{INK}" stroke-width="4"/>'
                f'<path d="M25 35 V13 Q25 5 34 5 Q43 5 43 13 V35 M57 35 V13 Q57 5 66 5 Q75 5 75 13 V35" fill="#e4b76f" stroke="{INK}" stroke-width="3"/>'
                f'<path d="M25 28 H43 M57 28 H75" stroke="#9b6d3c" stroke-width="2"/>'
                f'<rect x="18" y="44" width="64" height="22" rx="5" fill="{PAPER}" fill-opacity=".28" stroke="{INK}" stroke-width="2"/>'
                f'<path d="M89 47 H96 V59 H89 M23 83 V91 M77 83 V91" fill="none" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
                f'<circle cx="72" cy="72" r="4" fill="{GOLD}" stroke="{INK}" stroke-width="1.5"/>')
    if name == "rake":
        return (f'<path d="M50 28 L70 94" stroke="#8b654b" stroke-width="9" stroke-linecap="round"/>'
                f'<path d="M14 28 H86" stroke="{a}" stroke-width="8" stroke-linecap="round"/>'
                f'<path d="M18 29 L14 52 M34 29 L32 54 M50 29 V55 M66 29 L68 54 M82 29 L86 52" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>')
    if name == "fabric":
        return f'<path d="M10 29 Q30 10 50 29 Q70 10 90 29 V76 Q70 94 50 76 Q30 94 10 76 Z" fill="{a}" stroke="{INK}" stroke-width="3"/><path d="M17 39 Q35 25 50 39 Q67 25 83 39 M17 57 Q35 43 50 57 Q67 43 83 57" stroke="{PAPER}" stroke-width="3" fill="none"/>'
    if name == "sponge":
        return f'<rect x="10" y="25" width="80" height="55" rx="13" fill="#edc45f" stroke="{INK}" stroke-width="3"/><g fill="#c49a42"><circle cx="25" cy="41" r="4"/><circle cx="49" cy="34" r="4"/><circle cx="72" cy="49" r="5"/><circle cx="35" cy="65" r="4"/><circle cx="62" cy="68" r="4"/></g>'
    if name == "water":
        return f'<path d="M5 62 Q18 48 32 62 T60 62 T88 62 T116 62 V90 H5 Z" fill="#80b8d2" stroke="{INK}" stroke-width="2"/><path d="M5 73 Q18 60 32 73 T60 73 T88 73 T116 73" stroke="#eaf7f7" stroke-width="4" fill="none"/>'
    if name == "mountain":
        return f'<path d="M3 91 L35 24 L54 58 L72 12 L98 91 Z" fill="{a}" stroke="{INK}" stroke-width="3"/><path d="M27 40 L35 24 L44 42 L36 39 L33 48 Z M64 31 L72 12 L83 38 L72 32 L69 40 Z" fill="{PAPER}"/>'
    if name == "flag":
        return f'<path d="M20 95 V7" stroke="{INK}" stroke-width="5"/><path d="M22 10 Q52 0 83 15 V53 Q52 39 22 51 Z" fill="{a}" stroke="{INK}" stroke-width="3"/>'
    if name == "coins":
        return "".join(f'<ellipse cx="{x}" cy="{y}" rx="25" ry="11" fill="{GOLD}" stroke="{INK}" stroke-width="2"/><path d="M{x-25} {y} V{y+7} Q{x} {y+20} {x+25} {y+7} V{y}" fill="{GOLD}" stroke="{INK}" stroke-width="2"/>' for x,y in [(35,70),(65,58),(50,42)])
    if name == "jar":
        return f'<path d="M27 15 H73 V25 L82 37 V88 Q50 99 18 88 V37 L27 25 Z" fill="#dcebef" fill-opacity=".8" stroke="{INK}" stroke-width="3"/><rect x="25" y="7" width="50" height="10" rx="3" fill="{a}" stroke="{INK}" stroke-width="2"/><path d="M25 68 Q50 59 75 68 V86 Q50 96 25 86 Z" fill="{GOLD}" opacity=".85"/>'
    if name == "podium":
        return f'<path d="M18 20 H82 V92 H18 Z" fill="{a}" stroke="{INK}" stroke-width="3"/><path d="M18 20 L50 5 L82 20" fill="{GOLD}" stroke="{INK}" stroke-width="3"/><rect x="41" y="38" width="18" height="30" rx="4" fill="{PAPER}"/>'
    if name == "megaphone":
        return f'<path d="M15 42 L80 15 V82 L15 59 Z" fill="{a}" stroke="{INK}" stroke-width="3"/><path d="M23 58 L37 89 H52 L43 64" fill="{GOLD}" stroke="{INK}" stroke-width="3"/><path d="M85 32 Q98 48 85 65 M91 20 Q112 48 91 78" stroke="{GOLD}" stroke-width="3" fill="none"/>'
    if name == "scissors":
        return f'<circle cx="25" cy="75" r="13" fill="none" stroke="{a}" stroke-width="7"/><circle cx="51" cy="75" r="13" fill="none" stroke="{a}" stroke-width="7"/><path d="M34 64 L87 12 M44 64 L87 87" stroke="{INK}" stroke-width="5" stroke-linecap="round"/>'
    if name == "door":
        return f'<rect x="20" y="8" width="60" height="88" rx="3" fill="{a}" stroke="{INK}" stroke-width="4"/><rect x="29" y="17" width="42" height="33" fill="#dce8e9" stroke="{INK}" stroke-width="2"/><circle cx="67" cy="62" r="4" fill="{GOLD}"/>'
    if name == "target":
        return f'<circle cx="50" cy="50" r="43" fill="#f7f4ec" stroke="{INK}" stroke-width="3"/><circle cx="50" cy="50" r="29" fill="{CLAY}" stroke="{INK}" stroke-width="2"/><circle cx="50" cy="50" r="14" fill="{PAPER}" stroke="{INK}" stroke-width="2"/><path d="M50 50 L92 8 M80 9 L92 8 L91 20" stroke="{INK}" stroke-width="4" fill="none"/>'
    if name == "cup":
        return f'<path d="M22 15 H72 L67 90 H27 Z" fill="#d8e9ed" stroke="{INK}" stroke-width="3"/><path d="M27 58 H68 L66 86 H29 Z" fill="{BLUE}" opacity=".8"/><path d="M72 32 Q94 27 87 54 Q82 64 69 60" fill="none" stroke="{INK}" stroke-width="5"/><path d="M33 35 H57 M33 48 H50" stroke="{INK}" stroke-width="2"/>'
    if name == "umbrella":
        return f'<path d="M5 48 Q50 -2 95 48 Q74 39 62 58 Q50 39 38 58 Q24 39 5 48 Z" fill="{a}" stroke="{INK}" stroke-width="3"/><path d="M50 48 V85 Q50 99 65 91" stroke="{INK}" stroke-width="5" fill="none"/>'
    if name == "curtain":
        return f'<path d="M8 10 H92 V94 Q70 76 50 94 Q30 76 8 94 Z" fill="{a}" stroke="{INK}" stroke-width="3"/><path d="M30 12 Q40 42 30 82 M50 12 Q60 42 50 82 M70 12 Q80 42 70 82" stroke="{PAPER}" stroke-width="4" fill="none" opacity=".75"/>'
    if name == "warning":
        return f'<path d="M50 5 L96 88 H4 Z" fill="{GOLD}" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/><path d="M50 30 V59" stroke="{INK}" stroke-width="8" stroke-linecap="round"/><circle cx="50" cy="73" r="4" fill="{INK}"/>'
    if name == "bridge":
        return f'<path d="M5 45 Q50 5 95 45 V60 Q50 20 5 60 Z" fill="{a}" stroke="{INK}" stroke-width="3"/><path d="M5 48 H95 M20 49 V88 M80 49 V88" stroke="{INK}" stroke-width="5"/><path d="M5 88 H95" stroke="{INK}" stroke-width="4"/>'
    if name == "puzzle":
        return f'<path d="M8 8 H38 Q32 28 50 28 Q68 28 62 8 H92 V38 Q72 33 72 50 Q72 67 92 62 V92 H62 Q68 72 50 72 Q32 72 38 92 H8 V62 Q28 67 28 50 Q28 33 8 38 Z" fill="{a}" stroke="{INK}" stroke-width="3"/>'
    if name == "gear":
        return f'<circle cx="50" cy="50" r="34" fill="{a}" stroke="{INK}" stroke-width="3"/><circle cx="50" cy="50" r="13" fill="{PAPER}" stroke="{INK}" stroke-width="3"/>' + "".join(f'<rect x="44" y="2" width="12" height="18" rx="2" fill="{a}" stroke="{INK}" stroke-width="2" transform="rotate({i*45} 50 50)"/>' for i in range(8))
    if name == "key":
        return f'<circle cx="30" cy="45" r="20" fill="none" stroke="{GOLD}" stroke-width="9"/><path d="M48 45 H93 V57 H80 V70 H68 V57 H48" fill="{GOLD}" stroke="{INK}" stroke-width="3"/>'
    if name == "bulb":
        return f'<path d="M50 7 Q15 7 20 43 Q23 57 39 69 V82 H61 V69 Q77 57 80 43 Q85 7 50 7 Z" fill="{GOLD}" stroke="{INK}" stroke-width="3"/><path d="M39 82 H61 M40 91 H60 M44 98 H56" stroke="{INK}" stroke-width="4"/><path d="M50 26 V56 M38 40 L50 56 L62 40" stroke="{PAPER}" stroke-width="3" fill="none"/>'
    if name == "domino":
        return f'<rect x="12" y="10" width="34" height="80" rx="6" fill="{PAPER}" stroke="{INK}" stroke-width="3" transform="rotate(-12 29 50)"/><rect x="55" y="10" width="34" height="80" rx="6" fill="{a}" stroke="{INK}" stroke-width="3" transform="rotate(10 72 50)"/><path d="M29 50 H29 M72 50 H72" stroke="{INK}" stroke-width="6"/>'
    if name == "gavel":
        return f'<path d="M22 18 L40 5 L70 36 L52 52 Z" fill="{a}" stroke="{INK}" stroke-width="3"/><path d="M55 47 L80 78" stroke="#8b654b" stroke-width="10" stroke-linecap="round"/><path d="M45 86 H94 V96 H45 Z" fill="{GOLD}" stroke="{INK}" stroke-width="2"/>'
    if name == "mailbox":
        return f'<path d="M20 34 Q20 12 45 12 H80 Q90 12 90 27 V66 H20 Z" fill="{a}" stroke="{INK}" stroke-width="3"/><path d="M20 45 H90 M50 66 V95" stroke="{INK}" stroke-width="5"/><path d="M75 14 V3" stroke="{CLAY}" stroke-width="5"/>'
    if name == "graph":
        return f'<path d="M12 8 V88 H94" stroke="{INK}" stroke-width="4" fill="none"/><rect x="24" y="57" width="13" height="31" fill="{BLUE}"/><rect x="46" y="38" width="13" height="50" fill="{a}"/><rect x="68" y="18" width="13" height="70" fill="{GOLD}"/><path d="M20 64 L48 48 L70 32 L90 16" stroke="{CLAY}" stroke-width="4" fill="none"/>'
    if name == "spring":
        return f'<path d="M50 5 L27 18 L73 31 L27 44 L73 57 L27 70 L73 83 L50 96" fill="none" stroke="{a}" stroke-width="7" stroke-linejoin="round"/>'
    if name == "ladder":
        return f'<path d="M25 5 L12 95 M75 5 L88 95" stroke="{INK}" stroke-width="6"/>' + "".join(f'<path d="M18 {y} H82" stroke="{a}" stroke-width="5"/>' for y in (20,40,60,80))
    if name == "footprints":
        return f'<g fill="{a}" opacity=".9"><ellipse cx="27" cy="25" rx="9" ry="16" transform="rotate(-28 27 25)"/><ellipse cx="45" cy="58" rx="9" ry="16" transform="rotate(25 45 58)"/><ellipse cx="70" cy="27" rx="9" ry="16" transform="rotate(25 70 27)"/><ellipse cx="88" cy="63" rx="8" ry="15" transform="rotate(-25 88 63)"/></g>'
    if name == "handshake":
        return f'<path d="M5 50 L28 27 L47 40 L61 29 L95 53 L80 76 L60 65 L45 78 L25 63 Z" fill="{a}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/><path d="M28 49 L50 62 L68 49 M40 40 L57 51" stroke="{PAPER}" stroke-width="4" fill="none"/>'
    if name == "trophy":
        return f'<path d="M28 10 H72 V42 Q72 66 50 70 Q28 66 28 42 Z" fill="{GOLD}" stroke="{INK}" stroke-width="3"/><path d="M28 20 H12 Q10 49 33 51 M72 20 H88 Q90 49 67 51 M50 70 V89 M33 92 H67" stroke="{INK}" stroke-width="4" fill="none"/>'
    if name == "star":
        return f'<path d="M50 5 L62 36 L95 38 L69 59 L78 92 L50 73 L22 92 L31 59 L5 38 L38 36 Z" fill="{GOLD}" stroke="{INK}" stroke-width="3"/>'
    if name == "rope":
        return f'<path d="M8 75 Q28 8 50 50 T92 24" stroke="{a}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M8 75 Q28 8 50 50 T92 24" stroke="{PAPER}" stroke-width="2" fill="none" stroke-dasharray="4 7"/>'
    if name == "basket":
        return f'<path d="M15 42 H85 L76 91 H24 Z" fill="{a}" stroke="{INK}" stroke-width="3"/><path d="M30 42 Q50 2 70 42" fill="none" stroke="{INK}" stroke-width="4"/><path d="M30 45 V86 M50 45 V88 M70 45 V86 M18 61 H82" stroke="{PAPER}" stroke-width="3"/>'
    if name == "globe":
        return f'<circle cx="50" cy="44" r="38" fill="#d9e9ec" stroke="{INK}" stroke-width="3"/><path d="M17 42 Q30 22 42 29 Q47 41 38 51 Q29 62 20 58 M58 12 Q70 23 63 38 Q57 49 71 60 M15 44 H85 M50 7 Q28 44 50 81 Q72 44 50 7" fill="{GREEN}" stroke="{INK}" stroke-width="2"/><path d="M30 91 H70" stroke="{INK}" stroke-width="5"/>'
    if name == "arrow":
        return f'<path d="M8 43 H68 V20 L96 50 L68 80 V57 H8 Z" fill="{a}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
    if name == "seat":
        return f'<path d="M25 12 V55 H82 V32 H70 V44 H40 V12 Z" fill="{a}" stroke="{INK}" stroke-width="3"/><path d="M34 55 V91 M75 55 V91" stroke="{INK}" stroke-width="5"/>'
    if name == "frame":
        return f'<rect x="9" y="9" width="82" height="82" rx="4" fill="{GOLD}" stroke="{INK}" stroke-width="4"/><rect x="20" y="20" width="60" height="60" fill="#d9e9ed" stroke="{INK}" stroke-width="2"/><path d="M24 68 L42 45 L53 57 L64 40 L78 68" fill="{GREEN}" stroke="{INK}" stroke-width="2"/>'
    if name == "ruler":
        return f'<rect x="6" y="34" width="88" height="32" rx="4" fill="{GOLD}" stroke="{INK}" stroke-width="3"/><path d="M18 34 V48 M30 34 V44 M42 34 V48 M54 34 V44 M66 34 V48 M78 34 V44" stroke="{INK}" stroke-width="2"/>'
    if name == "shield":
        return f'<path d="M50 5 L88 20 V49 Q85 79 50 96 Q15 79 12 49 V20 Z" fill="{a}" stroke="{INK}" stroke-width="4"/><path d="M31 50 L45 65 L72 32" stroke="{PAPER}" stroke-width="6" fill="none"/>'
    if name == "stairs":
        return f'<path d="M8 88 H28 V68 H48 V48 H68 V28 H92 V92 H8 Z" fill="{a}" stroke="{INK}" stroke-width="3"/>'
    if name == "crown":
        return f'<path d="M10 78 L5 25 L31 47 L50 12 L69 47 L95 25 L90 78 Z" fill="{GOLD}" stroke="{INK}" stroke-width="3"/><path d="M10 83 H90" stroke="{INK}" stroke-width="6"/>'
    if name == "scale":
        return f'<path d="M50 15 V84 M22 85 H78 M20 30 H80 M30 30 L16 60 H44 Z M70 30 L56 60 H84 Z" stroke="{INK}" stroke-width="4" fill="none"/><path d="M50 10 L44 18 H56 Z" fill="{GOLD}"/>'
    if name == "signpost":
        return f'<path d="M50 22 V96" stroke="{INK}" stroke-width="6"/><path d="M50 20 H94 L83 38 H50 Z M50 47 H6 L17 65 H50 Z" fill="{a}" stroke="{INK}" stroke-width="3"/>'
    if name == "road":
        return f'<path d="M24 5 L4 95 H96 L76 5 Z" fill="#7e8c99" stroke="{INK}" stroke-width="3"/><path d="M50 13 V31 M50 45 V62 M50 76 V92" stroke="{PAPER}" stroke-width="5" stroke-linecap="round"/>'
    if name == "window":
        return f'<rect x="10" y="10" width="80" height="80" fill="#d8e9ed" stroke="{INK}" stroke-width="5"/><path d="M50 10 V90 M10 50 H90" stroke="{INK}" stroke-width="4"/><path d="M17 17 L42 17 L42 42 Z M58 58 L83 58 L83 83 Z" fill="{PAPER}" opacity=".55"/>'
    if name == "suit":
        return f'<path d="M32 8 L50 22 L68 8 L91 32 L74 50 L70 92 H30 L26 50 L9 32 Z" fill="#526b83" stroke="{INK}" stroke-width="3"/><path d="M32 8 L50 22 L42 48 L30 30 M68 8 L50 22 L58 48 L70 30" fill="{PAPER}" stroke="{INK}" stroke-width="2"/>'
    if name == "medal":
        return f'<path d="M32 5 H48 L55 48 H38 Z M52 5 H68 L62 48 H45 Z" fill="{a}" stroke="{INK}" stroke-width="2"/><circle cx="50" cy="69" r="23" fill="{GOLD}" stroke="{INK}" stroke-width="3"/><path d="M50 53 L56 65 L70 67 L60 77 L63 90 L50 83 L37 90 L40 77 L30 67 L44 65 Z" fill="{PAPER}"/>'
    if name == "lightning":
        return f'<path d="M56 4 L20 55 H45 L35 96 L83 38 H57 Z" fill="{GOLD}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
    if name == "hand":
        return f'<path d="M25 88 Q14 78 18 62 L24 31 Q27 22 33 27 L35 55 L39 15 Q42 7 49 14 L50 54 L56 18 Q63 11 68 20 L65 56 L73 32 Q81 25 84 36 L78 72 Q70 94 50 96 Z" fill="{SKIN}" stroke="{INK}" stroke-width="3"/>'
    if name == "heart":
        return f'<path d="M50 90 Q8 58 13 31 Q18 4 43 18 L50 27 Q70 1 88 20 Q110 52 50 90 Z" fill="{CLAY}" stroke="{INK}" stroke-width="3"/>'
    if name == "spotlight":
        return f'<path d="M40 5 H60 L94 91 H6 Z" fill="{GOLD}" opacity=".28"/><path d="M35 7 H65 L65 19 H35 Z" fill="{INK}"/><path d="M50 19 V35" stroke="{INK}" stroke-width="4"/>'
    if name == "puddle":
        return f'<path d="M6 64 Q18 45 35 57 Q55 40 72 58 Q91 52 96 70 Q85 90 17 87 Q2 81 6 64 Z" fill="#83b8d1" stroke="{INK}" stroke-width="2"/><path d="M28 68 Q45 58 61 68" stroke="{PAPER}" stroke-width="3" fill="none"/>'
    if name == "baton":
        return f'<rect x="8" y="40" width="84" height="20" rx="10" fill="{a}" stroke="{INK}" stroke-width="3" transform="rotate(-20 50 50)"/>'
    if name == "wrench":
        return f'<path d="M70 12 Q88 5 93 25 L79 39 L61 30 L34 77 Q27 90 17 83 Q8 76 18 64 L48 24 Q43 7 59 5 Z" fill="{a}" stroke="{INK}" stroke-width="3"/>'
    if name == "bed":
        return f'<path d="M10 48 H90 V86 H10 Z" fill="{a}" stroke="{INK}" stroke-width="3"/><path d="M10 47 V24 H32 Q44 24 44 47 M44 47 H90" fill="{PAPER}" stroke="{INK}" stroke-width="3"/><path d="M17 86 V98 M83 86 V98" stroke="{INK}" stroke-width="5"/>'
    if name == "petri":
        return f'<ellipse cx="50" cy="48" rx="43" ry="25" fill="#dceef0" stroke="{INK}" stroke-width="3"/><ellipse cx="50" cy="44" rx="38" ry="18" fill="{PAPER}" stroke="{BLUE}" stroke-width="2"/><circle cx="30" cy="42" r="4" fill="{a}"/><circle cx="51" cy="50" r="5" fill="{GREEN}"/><circle cx="69" cy="39" r="4" fill="{CLAY}"/>'
    if name == "hammer":
        return f'<path d="M20 15 L58 15 L58 38 L20 38 Z" fill="{a}" stroke="{INK}" stroke-width="3"/><path d="M43 38 L60 91" stroke="#8b654b" stroke-width="9" stroke-linecap="round"/>'
    if name == "shelves":
        return f'<path d="M10 10 V92 M90 10 V92 M10 35 H90 M10 62 H90 M10 89 H90" stroke="{INK}" stroke-width="5"/><rect x="18" y="16" width="14" height="18" fill="{CLAY}"/><rect x="38" y="18" width="20" height="16" fill="{BLUE}"/><rect x="64" y="15" width="18" height="19" fill="{GOLD}"/><rect x="20" y="42" width="25" height="18" fill="{GREEN}"/><rect x="52" y="41" width="28" height="19" fill="{a}"/>'
    if name == "sunrise":
        return f'<path d="M5 77 H95" stroke="{INK}" stroke-width="4"/><path d="M20 77 A30 30 0 0 1 80 77" fill="{GOLD}" stroke="{INK}" stroke-width="3"/><path d="M50 5 V19 M15 24 L26 34 M85 24 L74 34" stroke="{GOLD}" stroke-width="4"/>'
    if name == "wind":
        return f'<path d="M8 28 H74 Q90 28 84 14 Q80 5 70 12 M8 50 H92 Q105 50 94 65 Q86 73 78 64 M8 73 H61 Q74 73 70 86" stroke="{a}" stroke-width="6" fill="none" stroke-linecap="round"/>'
    if name == "bee":
        return f'<ellipse cx="50" cy="55" rx="24" ry="16" fill="{GOLD}" stroke="{INK}" stroke-width="3"/><path d="M40 41 V69 M56 40 V70" stroke="{INK}" stroke-width="5"/><ellipse cx="36" cy="30" rx="15" ry="10" fill="#e6f0f2" stroke="{INK}" stroke-width="2"/><ellipse cx="64" cy="30" rx="15" ry="10" fill="#e6f0f2" stroke="{INK}" stroke-width="2"/><circle cx="75" cy="54" r="3" fill="{INK}"/>'
    if name == "log":
        return f'<path d="M15 27 H83 Q95 30 90 72 Q85 91 17 80 Q5 74 10 42 Q10 30 15 27 Z" fill="#9d7557" stroke="{INK}" stroke-width="3"/><ellipse cx="18" cy="54" rx="8" ry="25" fill="#d6b18b" stroke="{INK}" stroke-width="2"/><path d="M25 44 Q55 35 80 45" stroke="#e1c09a" stroke-width="3" fill="none"/>'
    if name == "check":
        return f'<circle cx="50" cy="50" r="43" fill="{GREEN}" stroke="{INK}" stroke-width="3"/><path d="M25 51 L43 69 L77 29" stroke="{PAPER}" stroke-width="8" fill="none" stroke-linecap="round"/>'
    if name == "waterfall":
        return f'<path d="M18 5 H82 L72 94 H28 Z" fill="#8fc1d7" stroke="{INK}" stroke-width="3"/><path d="M33 15 V82 M50 15 V86 M67 15 V82" stroke="{PAPER}" stroke-width="5" opacity=".8"/>'
    if name == "pen":
        return f'<path d="M20 82 L70 18 L87 32 L37 95 Z" fill="{a}" stroke="{INK}" stroke-width="3"/><path d="M20 82 L13 98 L37 95 Z" fill="{GOLD}" stroke="{INK}" stroke-width="2"/>'
    if name == "coffee":
        return f'<path d="M22 28 H75 L69 88 H28 Z" fill="{PAPER}" stroke="{INK}" stroke-width="3"/><path d="M75 40 Q96 35 88 61 Q84 73 72 68" fill="none" stroke="{INK}" stroke-width="4"/><path d="M34 17 Q25 4 38 2 M53 17 Q44 4 57 2" stroke="{BLUE}" stroke-width="3" fill="none"/>'
    if name == "microphone":
        return f'<rect x="37" y="8" width="26" height="53" rx="13" fill="{a}" stroke="{INK}" stroke-width="3"/><path d="M23 43 Q20 77 50 77 Q80 77 77 43 M50 77 V94 M36 94 H64" stroke="{INK}" stroke-width="4" fill="none"/>'
    if name == "blackboard":
        return f'<rect x="7" y="10" width="86" height="70" rx="4" fill="#55776f" stroke="{INK}" stroke-width="4"/><path d="M23 30 H75 M23 45 H60 M23 60 H70" stroke="{PAPER}" stroke-width="3" opacity=".8"/><path d="M18 80 V95 M82 80 V95" stroke="{INK}" stroke-width="5"/>'
    if name == "leash":
        return f'<path d="M10 20 Q25 5 38 24 T65 48 T90 78" stroke="{a}" stroke-width="6" fill="none"/><circle cx="10" cy="20" r="7" fill="none" stroke="{INK}" stroke-width="3"/>'
    if name == "supply":
        return box("crate", a)
    if name == "coffee":
        return prop("cup", a)
    if name == "plastic-flower":
        return plant("plastic-flower", a)
    if name == "real-flower":
        return plant("flower", a)
    if name == "house":
        return building("house", a)
    if name == "bookcase":
        return prop("shelves", a)
    if name == "book":
        return paper("book", a)
    if name == "folder":
        return paper("folder", a)
    if name == "receipt":
        return paper("receipt", a)
    if name == "fruit":
        return plant("fruit", a)
    if name == "pen":
        return prop("pen", a)
    if name == "briefcase":
        return box("suitcase", a)
    if name == "stage":
        return prop("podium", a)
    return f'<circle cx="50" cy="50" r="32" fill="{a}" stroke="{INK}" stroke-width="3"/><circle cx="50" cy="50" r="12" fill="{PAPER}" stroke="{INK}" stroke-width="2"/>'

def draw_asset(asset: str, x: float, y: float, w: float, h: float, accent: str, flip: bool = False) -> str:
    family, _, variant = asset.partition(":")
    if family == "person":
        body = person(variant or "stand", accent)
    elif family == "crowd":
        body = "".join(f'<g transform="translate({x0} 0) scale(.56 .62)">{person("stand", [accent, TEAL, CLAY, "#8d91b8"][i%4])}</g>' for i,x0 in enumerate((0,70,140,210)))
        return f'<g transform="translate({x} {y}) scale({w/260:.4f} {h/100:.4f})">{body}</g>'
    elif family == "building":
        body = building(variant or "office", accent)
    elif family == "plant":
        body = plant(variant or "tree", accent)
    elif family == "paper":
        body = paper(variant or "document", accent)
    elif family == "box":
        body = box(variant or "crate", accent)
    elif family == "animal":
        body = animal(variant or "dog", accent)
    elif family == "vehicle":
        body = vehicle(variant or "car", accent)
    elif family == "instrument":
        body = instrument(variant or "phone", accent)
    elif family == "prop":
        body = prop(variant, accent)
    else:
        raise ValueError(f"Unknown illustration asset: {asset}")
    transform = f"translate({x+w if flip else x} {y}) scale({-w/100 if flip else w/100:.4f} {h/100:.4f})"
    return f'<g transform="{transform}">{body}</g>'

BG_TYPE = {
    "museum":"gallery", "theater":"theater", "lab":"lab", "park":"outdoor", "garden":"garden",
    "campus":"campus", "office":"office", "factory":"industrial", "harbor":"harbor",
    "ceremony":"ceremony", "storm":"storm", "market":"market", "hotel":"office", "road":"road",
    "mountain":"mountain", "archery":"outdoor", "kitchen":"home", "clinic":"clinic",
    "workshop":"workshop", "studio":"studio", "stadium":"stadium", "gallery":"gallery",
    "classroom":"classroom", "home":"home", "courtroom":"courtroom", "library":"library",
    "conference":"office", "street":"city", "sunrise":"sunrise", "shelter":"home",
    "bank":"city", "bridge":"river", "crossroads":"road", "shore":"shore", "forest":"forest",
    "cafe":"cafe", "warehouse":"warehouse",
}

def background(kind: str, accent: str) -> str:
    mode = BG_TYPE.get(kind, "outdoor")
    if mode in ("outdoor","garden","campus","harbor","mountain","road","river","shore","forest","sunrise","stadium"):
        sky = '<rect width="640" height="480" fill="url(#sky)"/>'
        if mode == "mountain":
            env = '<path d="M0 315 L135 135 L230 280 L370 105 L520 300 L640 180 V480 H0 Z" fill="#a9bdc5"/><path d="M95 188 L135 135 L166 190 L140 178 L127 197 Z M330 160 L370 105 L414 176 L372 152 L355 174 Z" fill="#f8f7f1"/><path d="M0 350 Q180 300 330 350 T640 340 V480 H0 Z" fill="#91ae8d"/>'
        elif mode == "harbor":
            env = '<path d="M0 275 H640 V480 H0 Z" fill="#86b6c9"/><path d="M0 310 Q60 290 120 310 T240 310 T360 310 T480 310 T640 310" stroke="#e8f2ef" stroke-width="5" fill="none"/><path d="M0 265 H640" stroke="#617f8c" stroke-width="3"/>'
        elif mode == "shore":
            env = '<path d="M0 285 Q150 260 310 290 T640 280 V480 H0 Z" fill="#83b7cb"/><path d="M0 355 Q180 330 330 360 T640 350 V480 H0 Z" fill="#e4c99b"/><path d="M0 310 Q80 295 160 310 T320 310 T480 310 T640 310" stroke="#eff7f4" stroke-width="5" fill="none"/>'
        elif mode == "road":
            env = '<path d="M0 300 H640 V480 H0 Z" fill="#c7d4d3"/><path d="M210 300 L120 480 H520 L430 300 Z" fill="#71818c"/><path d="M320 315 V350 M320 385 V420 M320 450 V470" stroke="#f8f4e8" stroke-width="7"/>'
        elif mode == "sunrise":
            env = '<rect width="640" height="330" fill="url(#sunrise)"/><circle cx="320" cy="275" r="95" fill="#efba68"/><path d="M0 330 Q150 260 300 340 T640 325 V480 H0 Z" fill="#8aa58d"/><path d="M0 390 Q150 340 310 400 T640 390 V480 H0 Z" fill="#6d927e"/>'
        elif mode == "stadium":
            env = '<path d="M0 110 Q320 10 640 110 V295 H0 Z" fill="#a8bdc9"/><path d="M0 190 H640 V300 H0 Z" fill="#d5dfe0"/><path d="M0 310 Q320 240 640 310 V480 H0 Z" fill="#b87e68"/><path d="M0 370 Q320 300 640 370" stroke="#f4e8d6" stroke-width="5" fill="none"/>'
        elif mode == "forest":
            env = '<path d="M0 320 Q170 260 330 325 T640 310 V480 H0 Z" fill="#91aa8d"/><path d="M0 375 Q180 335 330 375 T640 365 V480 H0 Z" fill="#6f927d"/>'
        else:
            env = '<path d="M0 325 Q140 275 280 325 T640 315 V480 H0 Z" fill="#91ae8d"/><path d="M0 390 Q170 350 330 390 T640 380 V480 H0 Z" fill="#789a81"/>'
        return sky + '<circle cx="530" cy="72" r="35" fill="#f0c36d" opacity=".9"/>' + env
    wall = '<rect width="640" height="355" fill="url(#wall)"/><rect y="355" width="640" height="125" fill="#e6d9c6"/><path d="M0 355 H640" stroke="#b5a894" stroke-width="4"/>'
    extras = {
        "gallery": '<path d="M70 80 H220 V205 H70 Z M420 65 H560 V200 H420 Z" fill="#e9e3d7" stroke="#a68e75" stroke-width="8"/><path d="M95 180 L145 110 L195 180 Z M445 175 Q490 90 535 175 Z" fill="#9ab6b0"/>',
        "theater": '<rect width="640" height="330" fill="#39465b"/><path d="M0 0 H130 Q100 180 150 330 H0 Z M640 0 H510 Q540 180 490 330 H640 Z" fill="#a75d5c"/><rect y="330" width="640" height="150" fill="#b68a68"/><path d="M0 355 H640" stroke="#f5e2bf" stroke-width="5"/>',
        "lab": '<rect x="50" y="55" width="170" height="130" rx="8" fill="#d7e9ec" stroke="#9db2ba" stroke-width="5"/><path d="M135 55 V185 M50 120 H220" stroke="#9db2ba" stroke-width="4"/><rect x="0" y="295" width="640" height="28" fill="#8ea6ae"/>',
        "office": '<rect x="60" y="55" width="150" height="130" rx="6" fill="#d6e7eb" stroke="#9db1ba" stroke-width="4"/><path d="M135 55 V185 M60 120 H210" stroke="#9db1ba" stroke-width="3"/><rect x="400" y="270" width="190" height="15" fill="#c49a74"/>',
        "industrial": '<path d="M0 230 L130 150 L250 230 L360 150 L510 230 V355 H0 Z" fill="#aab9bd"/><rect x="470" y="80" width="28" height="155" fill="#8e9da4"/><rect x="520" y="120" width="22" height="115" fill="#8e9da4"/>',
        "market": '<path d="M90 150 H550 L520 235 H120 Z" fill="#d98a69" stroke="{INK}" stroke-width="3"/><path d="M150 150 L180 235 M240 150 L270 235 M330 150 L360 235 M420 150 L450 235" stroke="#f7e6cb" stroke-width="16"/><rect x="110" y="235" width="420" height="100" fill="#c49a74" stroke="{INK}" stroke-width="3"/>',
        "classroom": '<rect x="150" y="60" width="340" height="170" rx="8" fill="#52756e" stroke="#26384a" stroke-width="8"/><path d="M190 110 H450 M190 150 H400 M190 190 H435" stroke="#f7f4e8" stroke-width="4" opacity=".7"/>',
        "courtroom": '<path d="M120 80 V300 M210 80 V300 M430 80 V300 M520 80 V300" stroke="#d1bfa7" stroke-width="25"/><path d="M80 290 H560 V340 H80 Z" fill="#9e7559" stroke="#26384a" stroke-width="4"/>',
        "home": '<rect x="65" y="70" width="165" height="140" rx="8" fill="#d8e8e9" stroke="#9eb2b8" stroke-width="5"/><path d="M145 70 V210 M65 140 H230" stroke="#9eb2b8" stroke-width="4"/><path d="M320 300 Q390 245 470 300 V355 H320 Z" fill="#c58f78"/>',
        "workshop": '<rect x="65" y="45" width="510" height="180" rx="10" fill="#d8d8d0" stroke="#b1aa9d" stroke-width="4"/><path d="M90 85 H550 M90 125 H550 M90 165 H550" stroke="#b9b5a9" stroke-width="3"/><rect x="0" y="305" width="640" height="28" fill="#ad8a69"/>',
        "clinic": '<rect x="80" y="65" width="160" height="140" rx="8" fill="#d8e8ed" stroke="#9bb2bb" stroke-width="4"/><path d="M160 95 V175 M120 135 H200" stroke="#d77b60" stroke-width="15"/><rect x="350" y="260" width="220" height="30" fill="#dce7e8"/>',
        "library": '<rect x="55" y="60" width="145" height="235" fill="#b58b67" stroke="#26384a" stroke-width="4"/><path d="M55 135 H200 M55 210 H200" stroke="#26384a" stroke-width="5"/><rect x="430" y="60" width="145" height="235" fill="#b58b67" stroke="#26384a" stroke-width="4"/><path d="M430 135 H575 M430 210 H575" stroke="#26384a" stroke-width="5"/>',
        "cafe": '<rect x="75" y="55" width="190" height="160" fill="#d8e8e9" stroke="#9bb2bb" stroke-width="5"/><path d="M170 55 V215 M75 135 H265" stroke="#9bb2bb" stroke-width="4"/><path d="M350 280 H570" stroke="#b58a6a" stroke-width="10"/>',
        "warehouse": '<path d="M40 130 L320 40 L600 130 V355 H40 Z" fill="#d5d5ce" stroke="#9b9a92" stroke-width="4"/><path d="M100 165 V330 M250 165 V330 M400 165 V330 M540 165 V330" stroke="#9b9a92" stroke-width="4"/>',
        "studio": '<rect x="60" y="55" width="520" height="270" rx="12" fill="#f0e8d9" stroke="#d2c5b1" stroke-width="4"/><circle cx="500" cy="100" r="45" fill="#d9e6e9"/>',
    }
    extra = extras.get(mode, '<rect x="60" y="55" width="180" height="140" fill="#d8e8e9" stroke="#9bb2bb" stroke-width="4"/>')
    extra = extra.replace("{INK}", INK)
    return wall + extra

def render_scene_svg(word: str, group: str, scene: dict) -> str:
    if group not in PALETTES:
        raise ValueError(f"Unknown word group: {group}")
    bg1, bg2, accent = PALETTES[group]
    layers = scene.get("layers", [])
    if len(layers) < 3:
        raise ValueError(f"{word}: scene must have at least three visual layers")
    background_svg = background(scene.get("background", "outdoor"), accent)
    rendered = []
    for layer in layers:
        if len(layer) not in (5, 6):
            raise ValueError(f"{word}: malformed layer {layer}")
        asset, x, y, w, h = layer[:5]
        flip = bool(layer[5]) if len(layer) == 6 else False
        rendered.append(draw_asset(asset, float(x), float(y), float(w), float(h), accent, flip))
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480" role="img">
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{bg1}"/><stop offset="1" stop-color="{bg2}"/></linearGradient>
  <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{bg1}"/><stop offset="1" stop-color="{PAPER}"/></linearGradient>
  <linearGradient id="sunrise" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8c4a2"/><stop offset="1" stop-color="#f8e7c8"/></linearGradient>
  <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#31475b" flood-opacity=".16"/></filter>
  <pattern id="grain" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="3" cy="4" r=".7" fill="#6e8290" opacity=".12"/><circle cx="17" cy="18" r=".6" fill="#6e8290" opacity=".1"/></pattern>
</defs>
<rect width="640" height="480" rx="34" fill="{PAPER}"/>
{background_svg}
<rect width="640" height="480" rx="34" fill="url(#grain)" opacity=".42"/>
<g filter="url(#soft)">{''.join(rendered)}</g>
<path d="M28 28 H72" stroke="{accent}" stroke-width="5" stroke-linecap="round" opacity=".55"/>
<circle cx="598" cy="34" r="5" fill="{accent}" opacity=".5"/>
</svg>'''

def build_all() -> dict:
    sample_path = PRIVATE / "words.sample-100.json"
    sample = json.loads(sample_path.read_text(encoding="utf-8"))
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    scenes = manifest.get("scenes", {})
    words = [row["headword"].casefold() for row in sample]
    missing = sorted(set(words) - set(scenes))
    extra = sorted(set(scenes) - set(words))
    if missing or extra:
        raise ValueError(f"scene manifest mismatch; missing={missing}, extra={extra}")
    OUT.mkdir(parents=True, exist_ok=True)
    for index, row in enumerate(sample, start=1):
        word = row["headword"]
        scene = scenes[word.casefold()]
        svg = render_scene_svg(word, row["sample_group"], scene)
        ET.fromstring(svg)
        (OUT / f"{index:03d}.svg").write_text(svg, encoding="utf-8")
    return {"generated": len(sample), "output": str(OUT), "style": manifest.get("style", "original-scene-svg-v1")}

if __name__ == "__main__":
    print(json.dumps(build_all(), ensure_ascii=False, indent=2))
