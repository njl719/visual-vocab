"""为构图碰撞簇生成区分元素提案（只读输入，产出提案文件）。

读取 .local/visual-expansion/qa-triage/triage.json 的 D 类标记，按连通分量归并簇，
对每簇每词给出"专属元素三元组 + 建议背景 + 区分理由"。所有资产/背景 slug 都会
对照 scripts/scene_illustrations.py 的现有词汇表校验，提案不含渲染器不支持的元素。

产出 .local/visual-expansion/qa-triage/collision-fixes-proposal.json。

运行：python -I scripts/build_collision_fixes_proposal.py
"""
from __future__ import annotations

import json
import re
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / ".local/visual-expansion"
SRC = ROOT / "scripts/scene_illustrations.py"

# 同簇每词至少一个专属元素或专属背景；仅使用渲染器现有词汇表。
ASSIGNMENTS: dict[str, tuple[list[str], str, str]] = {
    "accuse": (["person:judge", "paper:receipt", "prop:warning"], "courtroom", "法官+起诉状+警示：指向被告的控告"),
    "enforce": (["person:work", "prop:hammer", "paper:book"], "factory", "强力推行：工序感+法典，脱离法庭"),
    "execute": (["person:judge", "paper:stamp", "prop:door"], "courtroom", "依法执行判决：盖章+封闭之门"),
    "govern": (["person:talk", "prop:globe", "paper:book"], "conference", "治理全局：地球仪+议事"),
    "impose": (["person:give", "paper:newspaper", "prop:lever"], "office", "强加于人：递交+杠杆压制"),
    "judicial": (["person:judge", "prop:gavel", "prop:scale"], "courtroom", "族基准：法庭整体属性词"),
    "law": (["person:read", "paper:book", "prop:scale"], "library", "一条法典条文：图书馆场景"),
    "lawsuit": (["person:talk", "person:refuse", "paper:envelope"], "courtroom", "双方对抗：诉状+对立姿态"),
    "legal": (["person:talk", "paper:book", "prop:scale"], "office", "法律咨询：办公室场景"),
    "verdict": (["person:present", "prop:gavel", "paper:receipt"], "courtroom", "落槌宣布结果：裁决书"),
    "aggressive": (["person:shoot", "prop:target", "person:run"], "stadium", "主动攻击姿态"),
    "ban": (["person:refuse", "prop:signpost", "prop:fence"], "road", "明令禁止：禁行牌+围栏"),
    "caution": (["person:walk", "prop:warning", "prop:footprints"], "road", "谨慎行走：警示+驻足"),
    "defy": (["person:climb", "person:refuse", "prop:fence"], "crossroads", "违抗：翻越围栏"),
    "ambitious": (["person:think", "prop:mountain", "prop:star"], "mountain", "仰望高目标"),
    "challenge": (["person:climb", "prop:mountain", "prop:question"], "mountain", "攀登未知"),
    "endeavour": (["person:work", "prop:mountain", "prop:rope"], "mountain", "艰苦努力"),
    "overcome": (["person:give", "prop:mountain", "prop:arrow"], "mountain", "越过山顶"),
    "income": (["person:work", "prop:coins", "paper:receipt"], "office", "劳动所得"),
    "pay": (["person:give", "prop:coins", "paper:receipt"], "market", "当面付款"),
    "payment": (["person:sign", "prop:coins", "paper:receipt"], "bank", "记账式收付"),
    "transaction": (["person:give", "box:container", "paper:receipt"], "market", "一整笔买卖"),
    "admire": (["person:read", "prop:spotlight", "person:present"], "studio", "台下的欣赏者"),
    "boast": (["person:present", "prop:medal", "prop:megaphone"], "studio", "自吹自擂：奖牌+大声宣扬"),
    "eminent": (["person:stand", "prop:spotlight", "prop:crown"], "conference", "聚光灯下的显赫"),
    "impress": (["person:present", "prop:star", "crowd:stand"], "studio", "令人印象深刻的演出"),
    "appropriate": (["person:think", "paper:book", "prop:check"], "office", "选对位置"),
    "confirm": (["person:sign", "paper:receipt", "prop:check"], "office", "签字确认"),
    "ensure": (["person:work", "paper:receipt", "prop:check"], "factory", "逐项保证"),
    "license": (["person:sign", "paper:stamp", "paper:ticket"], "office", "官方许可双证"),
    "command": (["person:present", "prop:megaphone", "crowd:stand"], "conference", "发号施令"),
    "jury": (["crowd:stand", "person:judge", "paper:book"], "courtroom", "陪审团群像"),
    "preside": (["person:judge", "prop:podium", "crowd:stand"], "conference", "主持席"),
    "celebrity": (["person:stand", "prop:spotlight", "crowd:stand"], "studio", "聚光灯下的名人"),
    "entertain": (["person:talk", "prop:stage", "crowd:stand"], "theater", "逗乐观众"),
    "performance": (["person:present", "prop:stage", "prop:spotlight"], "theater", "一场演出"),
    "certify": (["person:work", "paper:stamp", "paper:receipt"], "office", "盖章认证"),
    "endorse": (["person:sign", "paper:newspaper", "person:present"], "street", "公开背书"),
    "guarantee": (["person:sign", "paper:envelope", "prop:handshake"], "office", "握手担保"),
    "outrage": (["person:worry", "person:talk", "prop:megaphone"], "street", "抗议怒吼"),
    "threat": (["person:worry", "prop:warning", "prop:lightning"], "storm", "威胁信号"),
    "threaten": (["person:refuse", "prop:lightning", "person:worry"], "storm", "扬言恐吓"),
    "first": (["person:run", "prop:medal", "prop:arrow"], "stadium", "第一名"),
    "incentive": (["person:run", "prop:medal", "prop:coins"], "stadium", "奖金激励"),
    "leading": (["person:run", "prop:arrow", "crowd:stand"], "road", "领先人群"),
    "global": (["prop:globe", "crowd:stand", "person:talk"], "conference", "全球连接"),
    "throughout": (["prop:arrow", "prop:calendar", "crowd:stand"], "road", "遍及全程"),
    "universal": (["prop:globe", "crowd:stand", "prop:heart"], "campus", "共同价值"),
    "decision": (["person:think", "paper:receipt", "prop:check"], "office", "权衡后决定"),
    "legitimate": (["person:judge", "prop:scale", "paper:stamp"], "courtroom", "法律正当"),
    "valid": (["person:think", "prop:scale", "prop:check"], "office", "规则有效"),
    "ethic": (["person:think", "paper:book", "prop:heart"], "library", "道德准则"),
    "fair": (["person:judge", "prop:scale", "crowd:stand"], "courtroom", "公平对待双方"),
    "moral": (["person:talk", "prop:heart", "person:think"], "campus", "道德判断"),
    "alternate": (["prop:domino", "prop:arrow", "instrument:clock"], "road", "轮流交替"),
    "concurrent": (["prop:parallel", "instrument:clock", "person:walk"], "road", "两条时间线并存"),
    "continuous": (["prop:rail", "instrument:clock", "person:walk"], "road", "连续轨道"),
    "amend": (["person:work", "paper:newspaper", "prop:scissors"], "office", "修订稿"),
    "signature": (["person:sign", "paper:receipt", "prop:pen"], "bank", "签名"),
    "statement": (["person:talk", "paper:newspaper", "prop:megaphone"], "conference", "公开发表声明"),
    "association": (["person:give", "crowd:stand", "building:institution"], "campus", "结社"),
    "guild": (["person:work", "crowd:stand", "building:factory"], "factory", "同业行会"),
    "together": (["person:give", "crowd:stand", "prop:heart"], "campus", "共同在一起"),
    "polite": (["person:talk", "prop:handshake", "person:give"], "cafe", "礼貌寒暄"),
    "sociable": (["person:walk", "crowd:stand", "person:talk"], "street", "主动合群"),
    "social": (["crowd:stand", "person:give", "prop:stage"], "theater", "联谊活动"),
    "commodity": (["box:container", "prop:scale", "paper:ticket"], "market", "定价商品"),
    "considerable": (["prop:coins", "box:container", "prop:scale"], "warehouse", "量大可称"),
    "substantial": (["person:work", "prop:coins", "box:container"], "warehouse", "搬运大宗"),
    "hitherto": (["prop:hourglass", "prop:arrow", "instrument:clock"], "office", "迄今为止"),
    "previous": (["prop:calendar", "prop:arrow", "prop:footprints"], "home", "回望先前"),
    "subsequent": (["prop:calendar", "prop:arrow", "person:walk"], "road", "走向随后"),
    "enlarge": (["prop:camera", "prop:window", "prop:arrow"], "studio", "放大取景"),
    "realistic": (["prop:camera", "prop:frame", "person:read"], "studio", "如实记录"),
    "visual": (["prop:camera", "prop:eye", "prop:frame"], "studio", "视觉对焦"),
    "displace": (["person:work", "box:suitcase", "prop:arrow"], "warehouse", "原位移走"),
    "removal": (["person:carry", "box:container", "prop:door"], "warehouse", "搬出门外"),
    "transfer": (["vehicle:train", "box:suitcase", "prop:arrow"], "harbor", "转运"),
    "contrast": (["prop:scale", "prop:frame", "prop:question"], "gallery", "并列对比"),
    "distinct": (["prop:frame", "prop:eye", "person:think"], "gallery", "边界清楚"),
    "overlap": (["prop:frame", "prop:parallel", "prop:eye"], "gallery", "部分交叠"),
}


def valid_vocabulary() -> tuple[set[str], set[str]]:
    src = SRC.read_text(encoding="utf-8")
    props = set(re.findall(r'if name == "([\w-]+)"', re.search(r"def prop\(.*?(?=\ndef )", src, re.S).group(0)))
    person = set(re.findall(r'"(\w+)":', re.search(r"def person\(.*?(?=\ndef )", src, re.S).group(0)))
    families: dict[str, set[str]] = {}
    for fam in ["building", "plant", "paper", "box", "animal", "vehicle", "instrument"]:
        m = re.search(rf"def {fam}\(.*?(?=\ndef )", src, re.S)
        names = set(re.findall(r'variant == "([\w-]+)"', m.group(0)))
        for block in re.findall(r"variant in \(([^)]*)\)", m.group(0)):
            names |= set(re.findall(r'"([\w-]+)"', block))
        families[fam] = names
    assets = {f"prop:{p}" for p in props} | {f"person:{p}" for p in person} | {"crowd:stand"}
    assets |= {f"{fam}:{v}" for fam, vs in families.items() for v in vs}
    bgs = set(re.findall(r'"([\w-]+)"\s*:', re.search(r"BG_TYPE = \{(.*?)\}", src, re.S).group(1)))
    return assets, bgs


def clusters_from_triage() -> tuple[list[list[str]], dict[str, str]]:
    r = json.loads((BASE / "qa-triage/triage.json").read_text(encoding="utf-8"))
    parent: dict[str, str] = {}

    def find(x: str) -> str:
        parent.setdefault(x, x)
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    batch_of: dict[str, str] = {}
    for f in r["flags"]:
        for chk in f["checks"]:
            if chk.startswith("D:"):
                batch_of[f["headword"]] = f["batch"]
                others = [w.strip() for w in re.split("[、,，]", chk.split("与 ")[1].split(" 相同")[0])][1:]
                for w in others:
                    ra, rb = find(f["headword"]), find(w)
                    if ra != rb:
                        parent[ra] = rb
    clusters: dict[str, list[str]] = defaultdict(list)
    for w in parent:
        clusters[find(w)].append(w)
    big = sorted((sorted(c) for c in clusters.values() if len(c) > 1), key=len, reverse=True)
    return big, batch_of


def main() -> int:
    assets_ok, bgs_ok = valid_vocabulary()
    big, batch_of = clusters_from_triage()
    invalid: list[str] = []
    out_clusters = []
    for c in big:
        entry = {"size": len(c), "words": []}
        for w in c:
            if w not in ASSIGNMENTS:
                invalid.append(f"{w}: 无提案")
                continue
            assets, bg, why = ASSIGNMENTS[w]
            bad = [a for a in assets if a not in assets_ok]
            if bad:
                invalid.append(f"{w}: 资产 {bad}")
            if bg not in bgs_ok:
                invalid.append(f"{w}: 背景 {bg}")
            entry["words"].append({"headword": w, "batch": batch_of.get(w), "assets": assets, "background": bg, "rationale": why})
        out_clusters.append(entry)
    covered = sum(len(c["words"]) for c in out_clusters)
    payload = {
        "generated": "2026-11-04",
        "proposer": "AI (this session)",
        "status": "proposed — 供扩充管线复核后重新设计",
        "correction": "交接 09/11/12 所称『113 簇』为计算错误，实际 23 簇（81 词），特此更正",
        "cluster_count": len(big),
        "words_covered": covered,
        "slug_check_failed": invalid,
        "strategy": "同簇每词至少一个专属元素或专属背景；仅使用 scene_illustrations.py 现有词汇表",
        "clusters": out_clusters,
    }
    out = BASE / "qa-triage/collision-fixes-proposal.json"
    out.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"clusters": len(big), "words_covered": covered, "slug_check_failed": len(invalid), "out": str(out)}, ensure_ascii=False))
    if invalid:
        print("INVALID:", invalid[:10])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
