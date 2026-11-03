"""Batch 016（书序 1501–1600）逐词场景设计生成器。

设计原则（与既有批次一致）：一词一个语义锚点、恰好三个元素、
背景+元素组合在全库唯一（对照 b001–b015 已用组合自动换背景）、
图内不出现词头。产出 scene-design.json 后由
render_visual_expansion_batch.py 渲染并走结构闸门。

运行：python -I scripts/design_batch_016.py
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / ".local/visual-expansion"
BATCH = "b016-1501-1600"

# word.casefold() → (group, background, [main, support1, support2], memory_cue)
DESIGN: dict[str, tuple[str, str, list[str], str]] = {
    "mind": ("abstract", "library", ["prop:face", "prop:bulb", "person:think"], "头脑里亮起灯泡，思考由此而来。"),
    "redeem": ("action_verb", "market", ["person:give", "paper:ticket", "prop:coins"], "用票根换回硬币，把失去的补回来。"),
    "reduce": ("action_verb", "factory", ["prop:arrow", "person:work", "box:container"], "箭头一格格向下，箱子越缩越小。"),
    "reduction": ("abstract", "market", ["paper:ticket", "prop:percent", "prop:coins"], "标签上的百分号降下来，价格打了折。"),
    "refer": ("action_verb", "office", ["person:give", "paper:folder", "person:talk"], "把材料转交给同事，顺口提到这件事。"),
    "reference": ("abstract", "library", ["paper:book", "person:read", "prop:ruler"], "提到或写到的事都可作参考，书页间夹着标记随时翻查。"),
    "subject": ("concrete_noun", "classroom", ["paper:book", "person:talk", "prop:blackboard"], "黑板前翻开课本，讲的就是这节课的主题。"),
    "subjective": ("attribute", "cafe", ["prop:eye", "prop:question", "person:think"], "各有所好的判断全凭主观，问号只在自己眼里。"),
    "spoil": ("action_verb", "home", ["person:worry", "prop:umbrella", "box:gift"], "撑破的伞，和被宠坏的孩子收到的太多礼物。"),
    "sponsor": ("action_verb", "stadium", ["person:give", "prop:coins", "prop:flag"], "赞助商递上资金，赛场挂起他的旗帜。"),
    "spread": ("action_verb", "street", ["person:talk", "prop:megaphone", "crowd:stand"], "一传十十传百，人群里消息四处扩散。"),
    "spur": ("concrete_noun", "stadium", ["person:run", "prop:arrow", "prop:star"], "马刺一夹马就快跑，箭头指着目标催人前进。"),
    "spy": ("concrete_noun", "street", ["person:think", "prop:camera", "instrument:phone"], "间谍假装看手机，镜头却悄悄对准人群。"),
    "stability": ("abstract", "office", ["prop:scale", "building:institution", "person:stand"], "天平不晃、大楼不动，稳定就是站得住。"),
    "stable": ("attribute", "home", ["prop:scale", "person:stand", "box:suitcase"], "天平稳稳、人站得直、行李不倒——都是稳。"),
    "staff": ("concrete_noun", "office", ["crowd:stand", "person:work", "building:office"], "一群戴工牌的同事在办公楼里各就各位。"),
    "stage": ("abstract", "theater", ["prop:stage", "person:walk", "prop:footprints"], "人生像舞台，一步一个脚印走过阶段。"),
    "twist": ("action_verb", "workshop", ["person:work", "prop:rope", "prop:zigzag"], "双手把绳子拧成麻花。"),
    "trivial": ("attribute", "home", ["prop:dice", "person:sit", "prop:check"], "掷骰子的小事不必勾选，琐碎到不值一提。"),
    "try": ("action_verb", "market", ["person:work", "box:gift", "prop:question"], "先拿试用装试一试，才知道合不合适。"),
    "tumble": ("action_verb", "road", ["person:run", "prop:stairs", "prop:arrow"], "下楼梯踩空，连人带包滚下来。"),
    "turbulent": ("attribute", "storm", ["prop:wind", "person:worry", "vehicle:ship"], "风暴里的小船摇摇晃晃，人心也动荡。"),
    "turn": ("action_verb", "office", ["person:stand", "prop:gear", "prop:arrow"], "齿轮一转，人跟着转身。"),
    "turnover": ("abstract", "bank", ["prop:graph", "prop:coins", "person:work"], "柱子越高营业额越大，人来人往也是流动率。"),
    "type": ("concrete_noun", "office", ["box:container", "person:read", "prop:ruler"], "同类放进同一格，类型一目了然。"),
    "typical": ("attribute", "home", ["person:stand", "prop:face", "prop:check"], "一看就是标准样本，典型得像教科书画的。"),
    "voluntary": ("attribute", "campus", ["person:give", "prop:heart", "crowd:stand"], "没人强迫，发自内心举手帮忙。"),
    "volunteer": ("concrete_noun", "campus", ["person:nurse", "prop:heart", "crowd:stand"], "戴小红帽的志愿者总是冲在前面。"),
    "vote": ("concrete_noun", "conference", ["paper:ticket", "box:container", "person:talk"], "一张张选票投进票箱，少数服从多数。"),
    "vulgar": ("attribute", "theater", ["person:talk", "prop:megaphone", "prop:warning"], "剧场里大喊大叫还讲脏话，粗俗刺耳。"),
    "vulnerable": ("attribute", "storm", ["person:worry", "prop:umbrella", "prop:wind"], "破伞挡不住风雨，人最容易在弱点上受伤。"),
    "author": ("concrete_noun", "home", ["person:read", "paper:book", "prop:pen"], "作者伏案执笔，把名字留在书的封面上。"),
    "authority": ("abstract", "courtroom", ["person:judge", "prop:podium", "building:institution"], "权威坐在高位，规则由他解释。"),
    "auxiliary": ("attribute", "factory", ["instrument:battery", "person:work", "prop:toolbox"], "主力之外还有备用的电池和工具箱，起辅助作用。"),
    "avail": ("action_verb", "office", ["person:work", "prop:bulb", "paper:receipt"], "好办法终于派上用场。"),
    "available": ("attribute", "market", ["prop:shelves", "person:talk", "prop:check"], "货架有货、人有空，都算有货可取。"),
    "critic": ("concrete_noun", "theater", ["person:read", "prop:pen", "prop:stage"], "散场灯亮，他还在写评论。"),
    "critical": ("attribute", "clinic", ["person:think", "prop:warning", "instrument:thermometer"], "病床边的仪器一响，就是关键时刻。"),
    "criticism": ("abstract", "theater", ["prop:megaphone", "paper:newspaper", "person:talk"], "报上的剧评一针见血。"),
    "criticize": ("action_verb", "office", ["person:talk", "prop:warning", "person:worry"], "上司指着报表连连摇头。"),
    "crucial": ("attribute", "lab", ["prop:target", "instrument:microscope", "person:think"], "显微镜下正是成败的关键一格。"),
    "culminate": ("action_verb", "mountain", ["person:climb", "prop:flag", "prop:arrow"], "一路攀登，最终在峰顶插旗收尾。"),
    "culprit": ("concrete_noun", "courtroom", ["person:stand", "prop:warning", "paper:receipt"], "罪证摆满桌，犯错的人无处可逃。"),
    "cultivate": ("action_verb", "garden", ["person:work", "plant:sprout", "prop:rake"], "翻土耕作播种，幼苗一天天长大。"),
    "culture": ("abstract", "museum", ["building:institution", "prop:vase", "crowd:stand"], "博物馆里的器物藏着族群的故事。"),
    "dual": ("attribute", "crossroads", ["prop:arrow", "person:think", "prop:mirror"], "一人两面，路口两个方向都是他。"),
    "dubious": ("attribute", "market", ["person:think", "prop:question", "box:crate"], "对着来路不明的货物直皱眉。"),
    "due": ("attribute", "office", ["prop:calendar", "paper:receipt", "person:work"], "因为约定，日历圈红的那天账单到期。"),
    "durable": ("attribute", "factory", ["box:crate", "person:work", "prop:check"], "摔打多年不坏，才是耐用。"),
    "duration": ("abstract", "office", ["prop:hourglass", "instrument:clock", "prop:ruler"], "沙漏和时钟量出这件事有多长。"),
    "duty": ("abstract", "office", ["person:work", "paper:book", "instrument:clock"], "值班表上写着你的名字，责任就来了。"),
    "dynamic": ("attribute", "stadium", ["person:run", "prop:arrow", "prop:lightning"], "起跑的瞬间全是向前的能量。"),
    "extinct": ("attribute", "forest", ["animal:bear", "prop:memorial", "person:read"], "纪念碑上刻着再也无法见到的物种。"),
    "extinguish": ("action_verb", "home", ["person:work", "prop:water", "prop:bulb"], "一桶水浇下去，火和灯一起灭了。"),
    "introduce": ("action_verb", "conference", ["person:give", "person:talk", "prop:microphone"], "主持人递上话筒，把新朋友介绍给大家。"),
    "introduction": ("abstract", "library", ["paper:book", "person:read", "prop:door"], "序言是一本书的门。"),
    "invest": ("action_verb", "bank", ["person:give", "prop:coins", "prop:graph"], "今天投入硬币，期待明天长成柱状图。"),
    "investment": ("abstract", "bank", ["prop:coins", "box:container", "prop:graph"], "投进箱里的每一枚，都是未来的图。"),
    "investigate": ("action_verb", "office", ["person:read", "prop:eye", "paper:folder"], "调查员翻开案卷，眼睛一页页不放过。"),
    "mutual": ("attribute", "cafe", ["prop:handshake", "person:give", "person:talk"], "你敬我一尺我敬你一丈，彼此都讲情义。"),
    "mysterious": ("attribute", "forest", ["person:think", "prop:question", "prop:cloud"], "雾里看不清的那个人影最神秘。"),
    "mystery": ("abstract", "lab", ["prop:question", "prop:dna", "person:think"], "显微镜下还有解不开的问号。"),
    "myth": ("abstract", "museum", ["paper:book", "prop:alien", "person:read"], "神话故事里飞出想象出来的生物。"),
    "noble": ("attribute", "gallery", ["prop:crown", "person:stand", "prop:medal"], "挺直的腰板和胸前的勋章，高贵由内而外。"),
    "norm": ("abstract", "campus", ["prop:ruler", "crowd:stand", "prop:check"], "大多数人都这么做，就成了正常行为的规范。"),
    "normal": ("attribute", "home", ["person:stand", "prop:check", "instrument:clock"], "按点起床一切照旧，这就是正常。"),
    "normalization": ("abstract", "office", ["prop:graph", "person:work", "prop:check"], "曲线从大起大落恢复正常，走向平稳。"),
    "note": ("concrete_noun", "classroom", ["paper:book", "prop:pen", "person:read"], "课本边角的便条记着老师的重点。"),
    "notion": ("abstract", "campus", ["prop:bulb", "person:think", "prop:question"], "脑子里冒出的念头带着问号。"),
    "public": ("attribute", "street", ["crowd:stand", "prop:signpost", "building:school"], "街上的标志和学校都属于大家。"),
    "publication": ("abstract", "library", ["paper:book", "paper:newspaper", "person:read"], "新书和报纸一起上架。"),
    "publicity": ("abstract", "street", ["prop:megaphone", "paper:newspaper", "crowd:stand"], "报纸头条和街头喇叭都在说同一件事。"),
    "publish": ("action_verb", "office", ["person:work", "paper:newspaper", "prop:pen"], "落笔付印出版，全世界都能读到。"),
    "result": ("abstract", "lab", ["prop:graph", "instrument:beaker", "person:think"], "试管里的反应最后都画进图表。"),
    "resultant": ("attribute", "lab", ["prop:graph", "prop:arrow", "instrument:beaker"], "前面的箭头一步步推出最后的结果。"),
    "resume": ("action_verb", "home", ["person:work", "prop:arrow", "instrument:clock"], "停了的钟重新走，活儿从断点继续。"),
    "reveal": ("action_verb", "theater", ["person:present", "prop:curtain", "prop:star"], "幕布一拉，揭示出藏着的答案。"),
    "revelation": ("abstract", "conference", ["paper:newspaper", "prop:eye", "person:talk"], "头版一登，真相人人看得见。"),
    "revenge": ("abstract", "crossroads", ["person:refuse", "prop:warning", "person:run"], "输了的人日夜想着报仇雪耻。"),
    "revenue": ("abstract", "bank", ["prop:coins", "box:container", "building:institution"], "千万枚硬币流进财政的大箱。"),
    "supply": ("abstract", "warehouse", ["box:container", "prop:graph", "person:work"], "仓库的箱子一排排，供应量看得见。"),
    "support": ("action_verb", "conference", ["person:give", "person:talk", "prop:check"], "关键时候拥护你、递上一把力。"),
    "suppose": ("action_verb", "campus", ["person:think", "prop:question", "paper:book"], "根据书里的事，推想一个可能。"),
    "suppress": ("action_verb", "conference", ["person:refuse", "paper:newspaper", "prop:shield"], "一纸禁令把消息压了下去。"),
    "supplement": ("abstract", "library", ["paper:newspaper", "paper:book", "prop:supply"], "正刊之外增补的那一份。"),
    "system": ("abstract", "lab", ["prop:gear", "prop:puzzle", "person:think"], "齿轮咬齿轮，一套系统转起来。"),
    "systematic": ("attribute", "office", ["person:work", "prop:ruler", "prop:check"], "一二三四按清单来，一步不乱。"),
    "logic": ("abstract", "campus", ["prop:puzzle", "person:think", "prop:arrow"], "一环推一环的思维方式，就是逻辑。"),
    "logical": ("attribute", "campus", ["person:think", "prop:puzzle", "prop:check"], "拼图严丝合缝，道理说得通。"),
    "rescue": ("action_verb", "mountain", ["person:nurse", "person:climb", "prop:rope"], "救援队用绳子把困在山里的人拉上来。"),
    "research": ("abstract", "lab", ["instrument:microscope", "person:read", "paper:folder"], "研究者在显微镜和文献堆里探索结论。"),
    "resent": ("action_verb", "office", ["person:worry", "person:refuse", "prop:warning"], "被忽视的那份委屈变成了火气。"),
    "refresh": ("action_verb", "cafe", ["prop:cup", "person:talk", "prop:water"], "一杯凉水续上来，人立刻精神了。"),
    "refute": ("action_verb", "conference", ["person:refuse", "paper:newspaper", "prop:question"], "用事实驳斥对方的论点，问号拆掉站不住的地方。"),
    "region": ("concrete_noun", "mountain", ["prop:globe", "prop:signpost", "person:walk"], "地球仪上一块一块，各有各的名字。"),
    "regular": ("attribute", "home", ["instrument:clock", "prop:calendar", "person:walk"], "每天同一时间做同一件事。"),
    "regulate": ("action_verb", "factory", ["person:work", "prop:lever", "instrument:thermometer"], "用规则条例约束机器，拉杆调到标准。"),
    "regulation": ("abstract", "office", ["paper:book", "person:read", "prop:warning"], "条例手册写着规章，哪些事不能做。"),
    "replace": ("action_verb", "warehouse", ["person:work", "box:container", "prop:arrow"], "旧箱子被取代，新箱子顶替上来。"),
    "reply": ("action_verb", "office", ["paper:envelope", "person:talk", "prop:arrow"], "信读完了，提笔回一封。"),
}


def used_combos() -> set[tuple[str, frozenset[str]]]:
    used: set[tuple[str, frozenset[str]]] = set()
    for bdir in sorted((BASE / "batches").glob("b*")):
        if bdir.name == BATCH:
            continue
        manifest = bdir / "scene-manifest.json"
        if not manifest.is_file():
            continue
        data = json.loads(manifest.read_text(encoding="utf-8"))
        for it in data.get("items", []):
            used.add((it.get("background"), frozenset(it.get("assets", []))))
    return used


def main() -> int:
    words = json.loads((BASE / "batches" / BATCH / "words.json").read_text(encoding="utf-8"))
    expected = {row["headword"].casefold() for row in words}
    missing = expected - set(DESIGN)
    extra = set(DESIGN) - expected
    if missing or extra:
        raise ValueError(f"design coverage mismatch: missing={sorted(missing)[:8]}, extra={sorted(extra)[:8]}")

    taken = used_combos()
    scenes = {}
    swapped = []
    for row in words:
        w = row["headword"].casefold()
        group, bg, assets, cue = DESIGN[w]
        key = (bg, frozenset(assets))
        if key in taken:
            for alt in ("lab", "office", "market", "garden", "library", "studio", "park", "street"):
                if alt != bg and (alt, frozenset(assets)) not in taken:
                    swapped.append((w, bg, alt))
                    bg = alt
                    break
        taken.add((bg, frozenset(assets)))
        scenes[w] = {
            "group": group,
            "background": bg,
            "layers": [
                [assets[0], 200, 80, 240, 240],
                [assets[1], 55, 290, 130, 135],
                [assets[2], 455, 290, 130, 135],
            ],
            "memory_cue": cue,
        }

    design = {
        "version": 1,
        "batch": BATCH,
        "source": "AI 逐词设计（本会话），依据 lexicon 义项与渲染器现有词汇表",
        "principles": "一词一个语义锚点；三元素构图；背景+组合全库唯一；图内不出现词头",
        "scenes": scenes,
    }
    out = BASE / "batches" / BATCH / "scene-design.json"
    out.write_text(json.dumps(design, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"designed": len(scenes), "background_swapped": swapped}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
