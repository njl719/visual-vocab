"""为所有缺 scene-design.json 的批次生成逐词场景设计（关键词语义引擎初稿）。

设计策略（诚实分层）：
- 命中层：senses_zh/词头命中语义关键词库（约 60 个语义域）→ 语义贴合的设计。
- 回退层：未命中的词按词性模板 + 确定性哈希变体生成（质量较浅）。
- 全部条目标记 design_source=keyword_engine / fallback_template，
  一律 pending_human_qa，由 #/qa 审核台逐张把关，命中差的整批返修。

硬约束与既有批次一致：恰好 3 层、资产/背景只用品类白名单、
（背景, 元素集合) 全库唯一（对照全部现有 manifest + 本轮已生成）、
图内不出现词头（渲染器已检查）、坐标确定性抖动保证 SHA 唯一。

运行：python -I scripts/design_remaining_batches.py
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / ".local/visual-expansion"
BATCHES = BASE / "batches"
LEXICON = BASE / "lexicon.json"

# ---------- 语义域 → （主锚点, 次元素池, 背景, 域关键词） ----------
# 主锚点取第一命中；次元素从池中按词哈希轮换，保证组合多样。
DOMAINS: list[dict] = [
    {"kw": "法律 法庭 犯罪 罪 审判 诉讼 法官 律师 违法 司法 合法 判决 罪犯 证据 立法 宪法 监狱 刑罚 惩罚",
     "main": "prop:gavel", "pool": ["person:judge", "paper:receipt", "prop:scale", "paper:book"], "bg": "courtroom"},
    {"kw": "金融 银行 货币 投资 经济 财政 税 收入 利息 资金 预算 债券 基金 存款 付款 支付 报酬 工资 薪水 奖金",
     "main": "prop:coins", "pool": ["building:bank", "prop:graph", "person:give", "box:container"], "bg": "bank"},
    {"kw": "商业 买卖 市场 交易 商品 销售 贸易 顾客 客户 零售 批发 定价 折扣 广告 品牌 竞争",
     "main": "box:container", "pool": ["person:talk", "paper:receipt", "prop:scale", "person:give"], "bg": "market"},
    {"kw": "医疗 医生 疾病 药 健康 救治 治疗 病人 护士 医院 疫苗 细菌 病毒 伤口 康复 诊断",
     "main": "instrument:syringe", "pool": ["person:nurse", "instrument:thermometer", "prop:petri", "instrument:microscope"], "bg": "clinic"},
    {"kw": "学校 学习 教育 课程 考试 学生 老师 课堂 学科 知识 学问 教学 作业 毕业",
     "main": "building:school", "pool": ["prop:blackboard", "person:read", "paper:book", "person:think"], "bg": "classroom"},
    {"kw": "军队 战争 攻击 防御 武器 冲突 敌人 战斗 入侵 防卫 军事 士兵 导弹 爆炸",
     "main": "prop:shield", "pool": ["prop:warning", "person:refuse", "prop:lightning"], "bg": "storm"},
    {"kw": "时间 日期 历史 未来 持续 期限 钟点 时刻 年代 永久 暂时 延迟 推迟 准时",
     "main": "instrument:clock", "pool": ["prop:hourglass", "prop:calendar", "prop:arrow"], "bg": "office"},
    {"kw": "数字 数量 计算 统计 百分 比例 数据 概率 总计 平均 分数",
     "main": "prop:percent", "pool": ["prop:dice", "prop:graph", "prop:ruler"], "bg": "office"},
    {"kw": "科技 机器 设备 电子 电脑 网络 软件 硬件 智能 机器人 编程 互联网",
     "main": "instrument:phone", "pool": ["prop:laptop", "prop:gear", "person:work"], "bg": "lab"},
    {"kw": "科学 实验 研究 化学 生物 基因 显微 分析 学说 理论 探索 发现 发明",
     "main": "instrument:microscope", "pool": ["prop:petri", "prop:dna", "person:think"], "bg": "lab"},
    {"kw": "自然 山 河 海 洋 天气 气候 环境 森林 河流 湖泊 风暴 洪水 地震 生态 野生",
     "main": "prop:mountain", "pool": ["prop:water", "prop:cloud", "plant:tree"], "bg": "forest"},
    {"kw": "情感 爱 恨 喜 怒 哀 惧 感情 心情 热情 冷漠 同情 怜悯 嫉妒 骄傲 羞愧 幸福 悲伤 快乐",
     "main": "prop:heart", "pool": ["prop:face", "person:worry", "person:talk"], "bg": "home"},
    {"kw": "通信 消息 信 邮 电话 邮件 通知 广播 宣布 报道 声明 告知 传递",
     "main": "prop:mailbox", "pool": ["paper:envelope", "instrument:phone", "paper:newspaper"], "bg": "street"},
    {"kw": "出版 书 阅读 写作 文学 文章 章节 作者 期刊 杂志 图书 文字 翻译 编辑",
     "main": "paper:book", "pool": ["paper:newspaper", "person:read", "prop:pen"], "bg": "library"},
    {"kw": "食物 饮食 餐 烹饪 厨房 味道 饥饿 面包 咖啡 饮料 食谱 早餐 晚餐",
     "main": "prop:coffee", "pool": ["prop:toast", "prop:chips", "person:talk"], "bg": "kitchen"},
    {"kw": "交通 旅行 运输 船 飞行 火车 汽车 骑 旅程 港口 旅客 航线 司机",
     "main": "vehicle:ship", "pool": ["vehicle:train", "vehicle:bicycle", "box:suitcase"], "bg": "harbor"},
    {"kw": "建筑 房屋 城市 建设 住宅 公寓 工地 楼房 建造 拆除 结构",
     "main": "building:house", "pool": ["vehicle:crane", "person:work", "prop:window"], "bg": "street"},
    {"kw": "农业 耕种 植物 花 树 种植 收获 农民 土壤 园艺 灌溉 化肥",
     "main": "plant:sprout", "pool": ["prop:rake", "plant:tree", "person:work"], "bg": "garden"},
    {"kw": "运动 比赛 竞赛 球 冠军 运动员 奥林匹克 得分 训练 健身 跑步 马拉松",
     "main": "prop:trophy", "pool": ["person:run", "prop:target", "person:shoot"], "bg": "stadium"},
    {"kw": "音乐 艺术 表演 舞台 戏剧 绘画 雕塑 演唱 乐队 音乐会 观众 画廊 展览",
     "main": "instrument:piano", "pool": ["prop:microphone", "prop:stage", "person:present"], "bg": "theater"},
    {"kw": "宗教 神话 信仰 神灵 教堂 民俗 传统 仪式 祭祀 崇拜 传说",
     "main": "prop:memorial", "pool": ["paper:book", "person:talk", "prop:crown"], "bg": "ceremony"},
    {"kw": "社交 团队 协作 合作 朋友 人群 集体 社区 聚会 沟通 交流 谈判 会谈",
     "main": "crowd:stand", "pool": ["person:talk", "prop:handshake", "person:give"], "bg": "conference"},
    {"kw": "危险 威胁 事故 警告 风险 灾难 紧急 危机 安全 事故 消防",
     "main": "prop:warning", "pool": ["person:worry", "prop:lightning", "prop:water"], "bg": "storm"},
    {"kw": "权力 统治 政府 政治 总统 皇帝 王朝 帝国 殖民 主权 官员 行政",
     "main": "prop:crown", "pool": ["building:institution", "person:talk", "paper:book"], "bg": "conference"},
    {"kw": "死亡 生命 生育 出生 遗传 物种 灭绝 尸体 悼念 永生 后代",
     "main": "prop:embryo", "pool": ["prop:memorial", "prop:dna", "person:read"], "bg": "lab"},
    {"kw": "秘密 神秘 欺骗 怀疑 谎言 假装 隐藏 诡计 间谍 谜 未知",
     "main": "prop:question", "pool": ["person:think", "prop:cloud", "prop:mirror"], "bg": "lab"},
    {"kw": "工作 职业 劳动 任务 雇员 公司 办公 上班 员工 事业 岗位 项目 效率",
     "main": "person:work", "pool": ["prop:briefcase", "prop:laptop", "person:talk"], "bg": "office"},
    {"kw": "空间 位置 方向 边界 地区 区域 距离 路线 地址 范围 迁移 移动 转移",
     "main": "prop:signpost", "pool": ["prop:arrow", "person:walk", "prop:globe"], "bg": "crossroads"},
    {"kw": "声音 听 说 喊 叫 嗓音 沉默 安静 噪音 讨论 争论 辩论 演讲",
     "main": "prop:megaphone", "pool": ["instrument:speaker", "prop:speech", "person:talk"], "bg": "conference"},
    {"kw": "光 暗 颜色 视觉 眼睛 看 观察 影子 照亮 亮度 色彩",
     "main": "prop:eye", "pool": ["prop:spotlight", "prop:sun", "person:read"], "bg": "studio"},
    {"kw": "衣服 布料 纺织 时装 穿着 丝绸 棉布 时尚 缝纫",
     "main": "prop:fabric", "pool": ["prop:suit", "person:work", "prop:case"], "bg": "market"},
    {"kw": "信件 承诺 协议 合同 约定 条约 契约 签署 盖章 承诺书 公文",
     "main": "paper:envelope", "pool": ["paper:receipt", "prop:handshake", "person:sign"], "bg": "office"},
    {"kw": "假期 休闲 度假 海滩 露营 娱乐 放松 旅游 景点 民宿",
     "main": "box:suitcase", "pool": ["vehicle:bicycle", "prop:umbrella", "person:walk"], "bg": "shore"},
    {"kw": "增长 上升 提升 提高 发展 进步 繁荣 扩张 扩大 增加 增强",
     "main": "prop:graph", "pool": ["prop:arrow", "person:work", "plant:sprout"], "bg": "office"},
    {"kw": "减少 下降 降低 缩小 衰退 萎缩 削减 下降 节约 减少",
     "main": "prop:graph", "pool": ["prop:arrow", "prop:scale", "person:work"], "bg": "office"},
    {"kw": "帮助 支持 援助 救济 捐助 慈善 奉献 服务 贡献 协助",
     "main": "person:give", "pool": ["prop:handshake", "person:nurse", "prop:heart"], "bg": "conference"},
    {"kw": "破坏 损坏 毁灭 摧毁 砸 碎 污染 浪费 灾害",
     "main": "prop:hammer", "pool": ["person:worry", "prop:warning", "prop:puddle"], "bg": "storm"},
    {"kw": "修复 修理 纠正 改进 维护 修补 调整 改善 更新 保养",
     "main": "prop:wrench", "pool": ["person:work", "prop:toolbox", "prop:gear"], "bg": "workshop"},
    {"kw": "搜索 发现 找到 揭示 检查 审查 核实 查明 侦察 探究",
     "main": "prop:eye", "pool": ["person:think", "paper:folder", "prop:question"], "bg": "office"},
    {"kw": "自由 独立 解放 逃脱 释放 民主 权利 平等",
     "main": "prop:key", "pool": ["person:run", "crowd:stand", "prop:fence"], "bg": "crossroads"},
    {"kw": "限制 禁止 约束 管制 封锁 义务 强迫 压迫 阻止 服从",
     "main": "prop:fence", "pool": ["prop:warning", "person:refuse", "paper:book"], "bg": "road"},
    {"kw": "成功 胜利 成就 获奖 优越 顶尖 卓越 冠军 掌声 荣誉",
     "main": "prop:trophy", "pool": ["prop:medal", "person:present", "crowd:stand"], "bg": "stadium"},
    {"kw": "失败 挫折 倒闭 破产 输 落后 崩溃 坠落 跌倒",
     "main": "person:worry", "pool": ["prop:arrow", "person:run", "prop:stairs"], "bg": "road"},
    {"kw": "强 弱 力量 能量 体力 精力 强度 动力 电力 能源",
     "main": "prop:lever", "pool": ["instrument:battery", "person:work", "prop:lightning"], "bg": "factory"},
    {"kw": "睡眠 休息 醒 梦 放松 夜晚 早晨 作息",
     "main": "prop:bed", "pool": ["prop:calendar", "instrument:clock", "person:sit"], "bg": "home"},
    {"kw": "厨房 家具 住宅 家庭 父母 儿童 亲戚 婚姻 家务 邻居",
     "main": "building:house", "pool": ["person:give", "prop:chair", "person:talk"], "bg": "home"},
    {"kw": "想 思考 思维 认为 判断 决定 推理 考虑 疑惑 明白 理解 知道 意识 醒悟 聪明 智慧",
     "main": "person:think", "pool": ["prop:bulb", "prop:question", "prop:puzzle"], "bg": "office"},
    {"kw": "说 讲 告诉 讨论 辩论 解释 回答 提问 交谈 谈话 交流 表达 陈述 承诺 答应",
     "main": "person:talk", "pool": ["prop:microphone", "prop:speech", "person:present"], "bg": "conference"},
    {"kw": "写 记录 签名 填写 登记 书写 批注 起草",
     "main": "person:sign", "pool": ["prop:pen", "paper:receipt", "paper:book"], "bg": "office"},
    {"kw": "读 阅读 翻阅 浏览 审阅 朗读 背诵",
     "main": "person:read", "pool": ["paper:book", "paper:newspaper", "prop:eye"], "bg": "library"},
    {"kw": "跑 奔 逃 冲 赶 快速 急",
     "main": "person:run", "pool": ["prop:arrow", "prop:footprints", "prop:wind"], "bg": "stadium"},
    {"kw": "走 行走 步行 移动 前进 经过 路过 散步 跟随",
     "main": "person:walk", "pool": ["prop:footprints", "prop:signpost", "prop:arrow"], "bg": "road"},
    {"kw": "给 送 递 分享 捐 赠送 贡献 提供 供给 交给",
     "main": "person:give", "pool": ["box:gift", "prop:handshake", "prop:heart"], "bg": "conference"},
    {"kw": "拿 带 搬 运 携带 举 挑 负荷 承担",
     "main": "person:carry", "pool": ["box:suitcase", "prop:ladder", "person:work"], "bg": "warehouse"},
    {"kw": "获得 得到 收到 拥有 取得 赚 挣 赢 领取 继承",
     "main": "person:give", "pool": ["box:gift", "prop:coins", "prop:medal"], "bg": "market"},
    {"kw": "失去 丢失 丢 浪费 缺乏 缺少 短缺 遗失 损失",
     "main": "person:worry", "pool": ["prop:question", "box:suitcase", "prop:puddle"], "bg": "road"},
    {"kw": "改变 变化 转变 改造 改革 转换 调整 变成 转化 演变",
     "main": "person:work", "pool": ["prop:arrow", "prop:gear", "prop:mirror"], "bg": "factory"},
    {"kw": "保持 维持 保存 坚持 保留 继续 稳固 守护 保护 维修",
     "main": "person:stand", "pool": ["instrument:clock", "paper:book", "prop:shield"], "bg": "office"},
    {"kw": "开始 启动 创立 建立 开创 发起 开办 开张 起",
     "main": "person:work", "pool": ["prop:door", "prop:arrow", "prop:flag"], "bg": "office"},
    {"kw": "结束 完成 终止 停止 关闭 收尾 完毕 罢休 终结",
     "main": "person:stand", "pool": ["prop:check", "prop:door", "instrument:clock"], "bg": "office"},
    {"kw": "希望 想要 渴望 追求 梦想 目标 期待 愿望 立志 争取",
     "main": "person:think", "pool": ["prop:star", "prop:arrow", "prop:mountain"], "bg": "mountain"},
    {"kw": "重要 关键 主要 核心 重大 首要 至关",
     "main": "prop:target", "pool": ["prop:star", "prop:warning", "person:think"], "bg": "conference"},
    {"kw": "困难 复杂 艰难 难 棘手 深奥 曲折",
     "main": "prop:puzzle", "pool": ["person:think", "prop:fence", "prop:question"], "bg": "mountain"},
    {"kw": "简单 容易 轻松 便利 方便",
     "main": "person:sit", "pool": ["prop:check", "prop:door", "prop:arrow"], "bg": "home"},
    {"kw": "慢 缓慢 迟 拖延 滞后 落后",
     "main": "person:walk", "pool": ["prop:hourglass", "prop:puddle", "instrument:clock"], "bg": "road"},
    {"kw": "大 巨大 庞大 宏大 浩大 广阔 辽阔",
     "main": "building:house", "pool": ["prop:mountain", "person:stand", "crowd:stand"], "bg": "mountain"},
    {"kw": "小 微小 少量 细 微弱 渺小 琐碎",
     "main": "prop:dice", "pool": ["person:stand", "prop:cup", "prop:eye"], "bg": "home"},
    {"kw": "好 优秀 完美 出色 杰出 优良 精彩 卓越",
     "main": "prop:medal", "pool": ["prop:check", "prop:star", "person:present"], "bg": "ceremony"},
    {"kw": "坏 差 糟糕 恶劣 劣质 有害",
     "main": "prop:warning", "pool": ["person:worry", "prop:puddle", "prop:zigzag"], "bg": "storm"},
    {"kw": "新 现代 新鲜 创新 最新 刚",
     "main": "box:gift", "pool": ["prop:arrow", "plant:sprout", "prop:star"], "bg": "market"},
    {"kw": "旧 古老 传统 过时 陈旧 古代 原有",
     "main": "paper:book", "pool": ["prop:memorial", "prop:log", "person:read"], "bg": "museum"},
    {"kw": "多 丰富 大量 众多 频繁 密集 充足",
     "main": "crowd:stand", "pool": ["box:container", "prop:coins", "prop:shelves"], "bg": "warehouse"},
    {"kw": "少 稀少 罕见 稀缺 个别 稀稀落落",
     "main": "prop:dice", "pool": ["person:think", "prop:question", "prop:shelves"], "bg": "museum"},
    {"kw": "和平 安宁 平静 稳定 和谐 平衡",
     "main": "prop:heart", "pool": ["crowd:stand", "person:talk", "prop:scale"], "bg": "campus"},
    {"kw": "能源 电力 燃料 石油 煤炭 发电 供电",
     "main": "instrument:battery", "pool": ["building:factory", "prop:lightning", "person:work"], "bg": "factory"},
    {"kw": "电视 媒体 新闻 报道 镜头 节目 频道 直播 拍摄",
     "main": "instrument:projector", "pool": ["instrument:camera", "paper:newspaper", "crowd:stand"], "bg": "studio"},
    {"kw": "城市 乡村 农村 都市 郊区 街道 人口",
     "main": "building:house", "pool": ["prop:road", "crowd:stand", "plant:tree"], "bg": "street"},
    {"kw": "材料 原料 资源 木材 钢铁 布匹 库存 物资",
     "main": "box:container", "pool": ["prop:log", "prop:supply", "person:work"], "bg": "warehouse"},
    {"kw": "数学 几何 形状 角度 边 测量 计算 公式",
     "main": "prop:ruler", "pool": ["prop:diamond", "prop:parallel", "prop:percent"], "bg": "classroom"},
    {"kw": "东西南北 方位 方向 导航 指引 指南 罗盘",
     "main": "prop:signpost", "pool": ["prop:globe", "prop:arrow", "prop:compass"], "bg": "crossroads"},
    {"kw": "愤怒 生气 恼火 愤慨 气愤 暴怒 怒",
     "main": "person:refuse", "pool": ["prop:lightning", "prop:warning", "prop:face"], "bg": "storm"},
    {"kw": "悲伤 难过 心痛 忧郁 沮丧 失望 眼泪 哭",
     "main": "person:worry", "pool": ["prop:heart", "prop:water", "prop:face"], "bg": "home"},
    {"kw": "惊讶 震惊 意外 突然 奇怪 惊奇",
     "main": "person:talk", "pool": ["prop:bell", "prop:question", "prop:eye"], "bg": "theater"},
    {"kw": "财富 贫穷 贫困 富裕 巨富 缺钱",
     "main": "prop:coins", "pool": ["building:bank", "person:worry", "box:container"], "bg": "bank"},
    {"kw": "工具 器具 装置 仪器 设备 器械 用具",
     "main": "prop:toolbox", "pool": ["box:container", "instrument:beaker", "prop:lever"], "bg": "workshop"},
    {"kw": "污染 废物 垃圾 排放 有毒 雾霾 环保",
     "main": "prop:puddle", "pool": ["building:factory", "prop:warning", "prop:cloud"], "bg": "storm"},
]

# 词性回退模板（未命中关键词时）
POS_FALLBACK = {
    "v.": {"assets": ["person:work", "prop:arrow", "prop:check"], "bg": "office"},
    "n.": {"assets": ["prop:puzzle", "person:think", "paper:book"], "bg": "library"},
    "adj.": {"assets": ["prop:scale", "prop:check", "person:think"], "bg": "office"},
    "adv.": {"assets": ["prop:arrow", "instrument:clock", "person:walk"], "bg": "road"},
    "prep.": {"assets": ["prop:arrow", "box:container", "prop:ruler"], "bg": "office"},
    "conj.": {"assets": ["prop:arrow", "prop:parallel", "person:talk"], "bg": "road"},
    "pron.": {"assets": ["person:talk", "crowd:stand", "prop:handshake"], "bg": "conference"},
    "det.": {"assets": ["prop:ruler", "prop:check", "person:read"], "bg": "office"},
    "num.": {"assets": ["prop:percent", "prop:dice", "prop:graph"], "bg": "office"},
    "art.": {"assets": ["paper:book", "person:read", "prop:check"], "bg": "library"},
    "int.": {"assets": ["person:talk", "prop:speech", "crowd:stand"], "bg": "street"},
}

# 资产 → 中文标签（用于线索句）
LABELS = {
    "prop:gavel": "法槌", "prop:coins": "硬币", "building:bank": "银行", "prop:graph": "图表",
    "box:container": "货箱", "person:give": "递东西的人", "instrument:syringe": "注射器",
    "person:nurse": "护士", "instrument:thermometer": "体温计", "prop:petri": "培养皿",
    "instrument:microscope": "显微镜", "building:school": "学校", "prop:blackboard": "黑板",
    "person:read": "阅读的人", "paper:book": "书本", "person:think": "思考的人",
    "prop:shield": "盾牌", "prop:warning": "警示牌", "prop:lightning": "闪电",
    "instrument:clock": "时钟", "prop:hourglass": "沙漏", "prop:calendar": "日历",
    "prop:percent": "百分号", "prop:dice": "骰子", "prop:ruler": "标尺",
    "instrument:phone": "手机", "prop:laptop": "笔记本电脑", "prop:gear": "齿轮",
    "prop:mountain": "山峦", "prop:water": "水流", "prop:cloud": "云", "plant:tree": "树",
    "prop:heart": "红心", "prop:face": "面孔", "person:worry": "忧愁的人",
    "prop:mailbox": "邮箱", "paper:envelope": "信封", "paper:newspaper": "报纸",
    "prop:coffee": "咖啡", "prop:toast": "吐司", "prop:chips": "薯条",
    "vehicle:ship": "轮船", "vehicle:train": "火车", "vehicle:bicycle": "自行车",
    "box:suitcase": "行李箱", "building:house": "房屋", "vehicle:crane": "起重机",
    "prop:window": "窗户", "plant:sprout": "幼苗", "prop:rake": "钉耙",
    "plant:tree": "大树", "prop:trophy": "奖杯", "prop:target": "靶心",
    "person:run": "奔跑的人", "person:shoot": "瞄准的人", "instrument:piano": "钢琴",
    "prop:microphone": "话筒", "prop:stage": "舞台", "person:present": "展示的人",
    "prop:memorial": "纪念碑", "prop:crown": "王冠", "crowd:stand": "人群",
    "person:talk": "交谈的人", "prop:handshake": "握手", "person:work": "劳作的人",
    "prop:signpost": "路标", "prop:arrow": "箭头", "prop:globe": "地球仪",
    "prop:megaphone": "扩音器", "prop:speech": "对话气泡", "instrument:speaker": "扬声器",
    "prop:eye": "眼睛", "prop:spotlight": "聚光灯", "prop:sun": "太阳",
    "prop:fabric": "布料", "prop:suit": "西装", "prop:case": "盒子",
    "prop:handshake": "握手", "person:sign": "签署的人", "paper:receipt": "单据",
    "prop:umbrella": "雨伞", "person:walk": "行走的人", "prop:supply": "补给",
    "prop:bed": "床", "building:institution": "机构大楼", "prop:key": "钥匙",
    "prop:fence": "围栏", "prop:hammer": "锤子", "prop:wrench": "扳手",
    "prop:toolbox": "工具箱", "person:give": "递出的人", "prop:door": "门",
    "prop:medal": "奖章", "prop:dna": "DNA 链", "prop:alien": "想象的生物",
    "prop:check": "对勾", "prop:question": "问号", "prop:scale": "天平",
    "prop:sword": "剑", "prop:puddle": "水洼", "prop:stairs": "台阶",
    "prop:zigzag": "折线", "prop:mirror": "镜子", "prop:parallel": "平行线",
    "prop:rail": "轨道", "prop:domino": "多米诺", "prop:camera": "相机",
    "prop:footprints": "脚印", "prop:bench": "长椅", "person:sit": "坐着的人",
    "person:climb": "攀爬的人", "person:carry": "搬运的人", "prop:briefcase": "公文包",
    "prop:balloon": "气球", "instrument:battery": "电池", "prop:flag": "旗帜",
    "prop:podium": "讲台", "person:refuse": "拒绝的人", "prop:diamond": "钻石",
    "prop:jar": "罐子", "prop:chair": "椅子", "prop:desk": "书桌",
}


def zh_label(asset: str) -> str:
    return LABELS.get(asset, asset.split(":")[-1])


def match_domain(text: str) -> dict | None:
    for dom in DOMAINS:
        for kw in dom["kw"].split():
            if kw in text:
                return dom
    return None


def refresh_fallback() -> int:
    """只重生成 design_source 为 fallback_template 的词条（命中层不动）。"""
    lex_rows = json.loads(LEXICON.read_text(encoding="utf-8"))
    lexicon_by_word = {r["headword"].casefold(): r for r in lex_rows}
    cls_file = BASE / "qa-triage/bg-visual-classes.json"
    bg_class = json.loads(cls_file.read_text(encoding="utf-8")) if cls_file.is_file() else {}
    used: set[tuple[str, frozenset[str]]] = set()
    for bdir in sorted(BATCHES.glob("b*")):
        m = bdir / "scene-manifest.json"
        if m.is_file():
            d = json.loads(m.read_text(encoding="utf-8"))
            for it in d.get("items", []):
                used.add((bg_class.get(it["background"], it["background"]), frozenset(it["assets"])))
    fixed = 0
    for bdir in sorted(BATCHES.glob("b*")):
        design_path = bdir / "scene-design.json"
        if not design_path.is_file():
            continue
        design = json.loads(design_path.read_text(encoding="utf-8"))
        changed = False
        for w, sc in design["scenes"].items():
            if not sc.get("design_source", "").startswith("fallback"):
                continue
            row = lexicon_by_word.get(w)
            if not row:
                continue
            wid = row["id"]
            pos = (row.get("pos") or "n.").strip()
            sense0 = (row.get("senses_zh") or [""])[0]
            text = f"{row['headword']} {sense0} {' '.join((row.get('senses_zh') or [])[1:8])}"
            dom = match_domain(text)
            if not dom:
                continue
            h = int(hashlib.sha256(wid.encode("utf-8")).hexdigest(), 16)
            pool = list(dom["pool"]) + [a for a in ["person:talk", "paper:book", "prop:pen", "prop:arrow", "prop:eye", "prop:check", "prop:star", "prop:coins", "prop:heart", "prop:question", "person:read", "person:work", "crowd:stand", "prop:bulb", "prop:gear", "paper:newspaper", "prop:window", "instrument:clock", "prop:door", "prop:shelves"] if a not in dom["pool"]]
            placed = False
            for attempt in range(200):
                s2 = pool[(h + attempt) % len(pool)]
                s3 = pool[(h // 7 + attempt * 5) % len(pool)]
                if s3 == s2:
                    continue
                assets = [dom["main"], s2, s3]
                if len(set(assets)) < 3:
                    continue
                bg_try = dom["bg"] if attempt < 8 else list({"museum", "theater", "lab", "park", "garden", "campus", "office", "factory", "harbor", "storm", "market", "road", "mountain", "kitchen", "clinic", "workshop", "studio", "stadium", "gallery", "classroom", "home", "courtroom", "library", "conference", "street", "sunrise", "shelter", "bank", "bridge", "crossroads", "shore", "forest", "cafe", "warehouse", "archery", "hotel"})[(h + attempt) % 36]
                vcls = bg_class.get(bg_try, bg_try)
                key = (vcls, frozenset(assets))
                if key not in used:
                    used.add(key)
                    labels = "、".join(zh_label(a) for a in assets)
                    sc["background"] = bg_try
                    sc["layers"] = [[assets[0], 200, 80, 240, 240], [assets[1], 55, 290, 130, 135], [assets[2], 455, 290, 130, 135]]
                    sc["memory_cue"] = f"「{sense0[:14]}」的示意：{labels} 同框，联想词义。"
                    sc["design_source"] = "keyword_engine:" + dom["kw"].split()[0]
                    placed = True
                    fixed += 1
                    changed = True
                    break
        if changed:
            design_path.write_text(json.dumps(design, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"fallback_rescued": fixed}, ensure_ascii=False))
    return 0


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--refresh-fallback", action="store_true", help="只重生成回退层词条的设计")
    args = ap.parse_args()
    if args.refresh_fallback:
        return refresh_fallback()
    lexicon = json.loads(LEXICON.read_text(encoding="utf-8"))
    by_id = {r["id"]: r for r in lexicon}

    # 全库已用组合（既有批次），本轮生成时避开——背景按实测视觉类别判定
    # （37 个 slug 实际只有 24 种视觉，别名如 bank/ceremony、hotel/office 渲染相同）
    cls_file = BASE / "qa-triage/bg-visual-classes.json"
    bg_class = json.loads(cls_file.read_text(encoding="utf-8")) if cls_file.is_file() else {}
    used: set[tuple[str, frozenset[str]]] = set()
    for bdir in sorted(BATCHES.glob("b*")):
        m = bdir / "scene-manifest.json"
        if m.is_file():
            d = json.loads(m.read_text(encoding="utf-8"))
            for it in d.get("items", []):
                used.add((bg_class.get(it["background"], it["background"]), frozenset(it["assets"])))

    # 找出所有缺 scene-design.json 的批次
    todo = []
    for bdir in sorted(BATCHES.glob("b*")):
        if (bdir / "scene-design.json").is_file():
            continue
        words = json.loads((bdir / "words.json").read_text(encoding="utf-8"))
        todo.append((bdir, words))
    print(json.dumps({"batches_to_design": len(todo), "words": sum(len(w) for _, w in todo)}, ensure_ascii=False))

    rot = 0
    stats = {"hit": 0, "fallback": 0}
    # 中性辅助元素池：附加到每个域的元素池尾部，把组合空间扩到数万，避免同域词耗尽
    NEUTRAL = ["person:talk", "paper:book", "prop:pen", "prop:chair", "prop:window", "plant:tree", "instrument:clock", "prop:door", "crowd:stand", "person:stand", "prop:shelves", "prop:frame", "paper:newspaper", "prop:cup", "prop:key", "prop:bell", "prop:arrow", "prop:eye", "prop:check", "prop:star", "prop:coins", "prop:heart", "prop:puzzle", "prop:graph", "prop:briefcase", "prop:laptop", "paper:envelope", "prop:question", "person:read", "prop:flag", "prop:bed", "prop:desk"]
    for bdir, words in todo:
        scenes = {}
        for row in words:
            word = row["headword"]
            wid = row["id"]
            pos = (row.get("pos") or "n.").strip()
            senses = row.get("senses_zh") or [""]
            sense0 = senses[0]
            text = f"{word} {sense0} {' '.join(senses[1:8])}"
            h = int(hashlib.sha256(wid.encode("utf-8")).hexdigest(), 16)

            hit = None
            for dom in DOMAINS:
                for kw in dom["kw"].split():
                    if kw in text:
                        hit = dom
                        break
                if hit:
                    break

            if hit:
                stats["hit"] += 1
                main_asset = hit["main"]
                pool = list(hit["pool"])
                bg = hit["bg"]
                source = "keyword_engine:" + hit["kw"].split()[0]
            else:
                stats["fallback"] += 1
                fb = POS_FALLBACK.get(pos, POS_FALLBACK["n."])
                main_asset = fb["assets"][0]
                pool = fb["assets"][1:] + ["prop:question", "prop:arrow", "prop:eye", "prop:check", "prop:puzzle", "prop:gear", "person:talk", "prop:coins", "paper:book", "prop:star"]
                bg = fb["bg"]
                source = "fallback_template:" + pos

            # 中性辅助池并入：把组合空间扩到数万，避免同域词耗尽
            pool = pool + [a for a in NEUTRAL if a not in pool]
            # 组合唯一性：主背景 8 次尝试（元素轮换），之后背景也轮换，200 次必得空位
            bgs_all = ["museum", "theater", "lab", "park", "garden", "campus", "office", "factory", "harbor", "ceremony", "storm", "market", "hotel", "road", "mountain", "archery", "kitchen", "clinic", "workshop", "studio", "stadium", "gallery", "classroom", "home", "courtroom", "library", "conference", "street", "sunrise", "shelter", "bank", "bridge", "crossroads", "shore", "forest", "cafe", "warehouse"]
            placed = False
            for attempt in range(200):
                s2 = pool[(h + rot + attempt) % len(pool)]
                s3 = pool[(h // 7 + rot * 3 + attempt * 5) % len(pool)]
                if s3 == s2:
                    continue
                assets = [main_asset, s2, s3]
                if len(set(assets)) < 3:
                    continue
                bg_try = bg if attempt < 8 else bgs_all[(h + attempt) % len(bgs_all)]
                vcls = bg_class.get(bg_try, bg_try)
                key = (vcls, frozenset(assets))
                if key not in used:
                    used.add(key)
                    bg, assets = bg_try, assets
                    placed = True
                    break
            if not placed:
                raise ValueError(f"{wid}: 无法找到唯一组合（词汇表耗尽）")

            rot += 1
            # 线索：由构词元素 + 义项关键词组成（必含义项关键字）
            labels = "、".join(zh_label(a) for a in assets)
            cue = f"「{sense0[:14]}」的示意：{labels} 同框，联想词义。"
            scenes[word.casefold()] = {
                "group": ("abstract" if pos in ("n.",) and any(k in sense0 for k in "性度率状态过程概念思想制度体系") else
                          "action_verb" if pos.startswith("v") else
                          "attribute" if pos.startswith(("adj", "adv")) else
                          "concrete_noun" if pos.startswith("n") else "abstract"),
                "background": bg,
                "layers": [
                    [assets[0], 200, 80, 240, 240],
                    [assets[1], 55, 290, 130, 135],
                    [assets[2], 455, 290, 130, 135],
                ],
                "memory_cue": cue,
                "design_source": source,
            }

        design = {
            "version": 1,
            "batch": bdir.name,
            "source": "keyword_engine 初稿（AI 本会话）；命中层语义贴合，回退层模板化——全部待人工 QA",
            "principles": "一词一个语义锚点；三元素构图；背景+组合全库唯一；图内不出现词头",
            "scenes": scenes,
        }
        (bdir / "scene-design.json").write_text(json.dumps(design, ensure_ascii=False, indent=2), encoding="utf-8")

    print(json.dumps({"batches_done": len(todo), **stats}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
