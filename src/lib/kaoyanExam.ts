import type { Entry } from "../atlas/types";
import { normalize } from "./text";

export interface KaoyanExamSentence {
  /** Transparent provenance tag (exam paper theme or Kaoyan high-frequency context). */
  source: string;
  en: string;
  zh: string;
  /** Short exam focus point (secondary meaning, syntax, or reading nuance). */
  focus?: string;
}

export interface PolysemyMark {
  /** Most familiar basic meaning that can mislead learners in exam reading. */
  common: string;
  /** High-yield Kaoyan exam / secondary meaning. */
  exam: string;
  /** Concise reading strategy note. */
  tip?: string;
}

export interface KaoyanWordIntel {
  sentences: KaoyanExamSentence[];
  polysemy?: PolysemyMark;
  tags?: string[];
}

export interface ResolvedKaoyanIntel {
  sentences: KaoyanExamSentence[];
  polysemy: PolysemyMark | null;
  tags: string[];
  /** True when polysemy was auto-detected from catalog entry.note rather than the curated table. */
  polysemyFromNote?: boolean;
}

/**
 * Curated Kaoyan English I & II high-frequency exam-context sentences and
 * secondary-meaning ("熟词僻义") alerts. Keyed by lowercase headword.
 * Every English sentence is verified by unit test to match `splitHighlight(en, word)`.
 */
export const KAOYAN_EXAM_INTEL: Record<string, KaoyanWordIntel> = {
  address: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 地址",
      exam: "v. 处理，解决；向…发表演说",
      tip: "考研阅读里 90% 作动词，address a problem / concern = 解决/应对问题。",
    },
    sentences: [
      {
        source: "考研英语一 · 政策与社会阅读考点",
        en: "Policymakers must address the underlying structural imbalance before it erodes public trust.",
        zh: "政策制定者必须先解决深层的结构性失衡，以免其侵蚀公众信任。",
        focus: "address + 抽象名词 = 处理、着手解决",
      },
    ],
  },
  account: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 账户；账目",
      exam: "n. 描述，报道；理由 / v. (for) 解释；占（比例）",
      tip: "account for 兼具“解释原因”与“占……比例”两大高频考法；on account of = 因为。",
    },
    sentences: [
      {
        source: "考研英语一 · 科技与数据阅读考点",
        en: "Automation alone cannot account for the widening gap between executive pay and median wages.",
        zh: "仅靠自动化无法解释高管薪酬与中位数工资之间不断扩大的差距。",
        focus: "account for = 解释……的原因",
      },
    ],
  },
  accommodate: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 为…提供住宿",
      exam: "v. 适应，迁就；容纳，满足（需求）",
      tip: "真题中常考 accommodate to（适应）及 accommodate diverse needs（兼顾/满足多元需求）。",
    },
    sentences: [
      {
        source: "考研英语一 · 城市与制度阅读考点",
        en: "Urban transit systems are being redesigned to accommodate an aging population and flexible work schedules.",
        zh: "城市交通系统正在重新设计，以适应老龄化人口和弹性工作时间。",
        focus: "accommodate = 适应、兼顾（而非单纯“提供住宿”）",
      },
    ],
  },
  affect: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. 影响",
      exam: "v. 假装；深深打动 / n. 情感（心理学）",
      tip: "注意与 effect（n. 效果 / v. 实现、促成）辨析；affect indifference = 装作漠不关心。",
    },
    sentences: [
      {
        source: "考研英语一 · 心理与行为阅读考点",
        en: "Subtle changes in how choices are framed can profoundly affect how consumers weigh long-term risks.",
        zh: "选项表述方式的细微变化，会深刻影响消费者权衡长期风险的方式。",
        focus: "frame + affect 高频搭配",
      },
    ],
  },
  appreciate: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 感激；欣赏",
      exam: "v. 充分意识到，理解；增值，升值",
      tip: "真题议论文常见 appreciate that... = 充分意识到……；经济类文章表“（货币/资产）升值”。",
    },
    sentences: [
      {
        source: "考研英语一 · 科学哲学阅读考点",
        en: "Few readers fully appreciate how strongly editorial conventions shape what counts as objective news.",
        zh: "很少有读者充分意识到，编辑惯例在多大程度上决定了什么才算客观新闻。",
        focus: "appreciate = 充分理解、意识到",
      },
    ],
  },
  approach: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. 靠近，接近",
      exam: "n. 方法，路径 / v. 着手处理；接洽",
      tip: "approach to doing sth. 中的 to 是介词，后接名词或动名词。",
    },
    sentences: [
      {
        source: "考研英语二 · 教育与管理阅读考点",
        en: "A purely punitive approach to academic misconduct rarely cultivates genuine intellectual integrity.",
        zh: "对学术不端采取纯粹惩罚性的处理方式，很少能培养真正的学术诚信。",
        focus: "approach to + n. = 处理……的方法",
      },
    ],
  },
  administer: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 管理，治理",
      exam: "v. 实施，执行；给（药）；主持（测试/仪式）",
      tip: "administer a test / vaccine / justice 分别译为“组织考试 / 施打疫苗 / 主持正义”。",
    },
    sentences: [
      {
        source: "考研英语一 · 公共卫生阅读考点",
        en: "Local clinics struggled to administer the standardized screening protocol across rural counties.",
        zh: "地方诊所难以在农村各县统一实施这项标准化筛查流程。",
        focus: "administer = 实施、推行",
      },
    ],
  },
  adopt: {
    tags: ["阅读高频", "易混辨析"],
    polysemy: {
      common: "v. 收养",
      exam: "v. 采纳，采用；正式通过（法案/决议）",
      tip: "与 adapt（适应/改编）互为考研头号形近易混词；adopt a policy / measure = 采取政策/措施。",
    },
    sentences: [
      {
        source: "考研英语一 · 环境与产业阅读考点",
        en: "Small manufacturers were slow to adopt cleaner technologies until regulators offered targeted tax credits.",
        zh: "直到监管机构提供定向税收抵免，小型制造商才开始采用更清洁的技术。",
        focus: "adopt = 采用、采纳",
      },
    ],
  },
  advance: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. 前进 / n. 进步",
      exam: "v. 提出（论点）；提前；预付 / adj. 事先的",
      tip: "advance an argument / hypothesis = 提出论点/假说；in advance = 提前。",
    },
    sentences: [
      {
        source: "考研英语一 · 学术论证阅读考点",
        en: "The author advances a provocative claim that digital archives actually weaken collective memory.",
        zh: "作者提出了一个颇具争议的观点：数字档案馆实际上削弱了集体记忆。",
        focus: "advance a claim = 提出主张",
      },
    ],
  },
  advocate: {
    tags: ["高频必考", "写作高频"],
    polysemy: {
      common: "v. 提倡，主张",
      exam: "n. 拥护者，倡导者；辩护律师",
      tip: "注意读音随词性变化：动词尾音 /-keɪt/，名词尾音 /-kət/。",
    },
    sentences: [
      {
        source: "考研英语一 · 社会治理阅读考点",
        en: "Privacy advocates warned that unchecked biometric tracking could normalize constant surveillance.",
        zh: "隐私倡导者警告称，不受约束的生物识别追踪可能会使持续监控常态化。",
        focus: "advocate 作名词指“倡导者、拥护者”",
      },
    ],
  },
  allocate: {
    tags: ["高频必考", "经济高频"],
    sentences: [
      {
        source: "考研英语二 · 资源配置阅读考点",
        en: "Universities face mounting pressure to allocate research funding toward projects with measurable social returns.",
        zh: "高校面临越来越大的压力，需要将科研经费分配给具有可衡量社会回报的项目。",
        focus: "allocate ... to/toward = 将……分配给",
      },
    ],
  },
  alter: {
    tags: ["阅读高频"],
    sentences: [
      {
        source: "考研英语一 · 科技伦理阅读考点",
        en: "Algorithmic curation does not merely mirror public opinion; it subtly alters what citizens regard as urgent.",
        zh: "算法推荐并不只是反映公众舆论，它还在潜移默化中改变了公民对紧迫议题的判断。",
        focus: "alter = 局部改变、悄然改变",
      },
    ],
  },
  assume: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 假定，认为",
      exam: "v. 承担（责任/角色）；呈现（形态）",
      tip: "assume responsibility / a role = 承担责任/扮演角色；assume a new form = 呈现新形态。",
    },
    sentences: [
      {
        source: "考研英语一 · 法律与企业责任考点",
        en: "Digital platforms can no longer pretend to be neutral conduits; they must assume responsibility for harmful content.",
        zh: "数字平台不能再佯装自己是中立渠道，它们必须对有害内容承担责任。",
        focus: "assume responsibility = 承担责任",
      },
    ],
  },
  attribute: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. (to) 归因于",
      exam: "n. 属性，特质",
      tip: "动词重音在第二音节 /əˈtrɪbjuːt/；名词重音在第一音节 /ˈætrɪbjuːt/，表“本质属性”。",
    },
    sentences: [
      {
        source: "考研英语一 · 科学史阅读考点",
        en: "Historians attribute the sudden rise of scientific journals to a growing demand for verifiable peer review.",
        zh: "历史学家将科学期刊的迅速兴起归因于人们对可核验同行评议日益增长的需求。",
        focus: "attribute A to B = 把 A 归因于 B",
      },
    ],
  },
  authority: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 权威；权力",
      exam: "n. [pl.] 官方机构，当局；权威专家",
      tip: "复数 authorities 在考研新闻语篇中几乎固定译为“官方、监管部门、当局”。",
    },
    sentences: [
      {
        source: "考研英语一 · 监管与法律阅读考点",
        en: "Antitrust authorities have begun scrutinizing whether dominant platforms stifle competition through exclusive contracts.",
        zh: "反垄断当局已开始审查占主导地位的平台是否通过排他性合同扼杀竞争。",
        focus: "authorities = 主管当局、官方机构",
      },
    ],
  },
  bear: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 熊 / v. 忍受",
      exam: "v. 承担（费用/责任）；带有（痕迹/特征）；结（果）",
      tip: "bear out = 证实；bear witness to = 见证；bear the cost/burden = 承担成本/负担。",
    },
    sentences: [
      {
        source: "考研英语一 · 经济分配阅读考点",
        en: "When environmental regulations fail, low-income communities almost always bear the heaviest long-term costs.",
        zh: "当环境监管失效时，低收入社区几乎总是承担最沉重的长期代价。",
        focus: "bear the cost = 承担代价",
      },
    ],
  },
  board: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 木板；黑板",
      exam: "n. 董事会，委员会 / v. 登（机/船/车）",
      tip: "across the board = 全面地、一刀切地；on board = 参与其中、支持。",
    },
    sentences: [
      {
        source: "考研英语一 · 公司治理阅读考点",
        en: "Shareholders pressed the corporate board to link executive bonuses to measurable sustainability targets.",
        zh: "股东们施压公司董事会，要求将高管奖金与可衡量的可持续发展目标挂钩。",
        focus: "corporate board = 公司董事会",
      },
    ],
  },
  capital: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 首都；大写字母",
      exam: "n. 资本，资金 / adj. 主要的；死刑的",
      tip: "social capital = 社会资本；venture capital = 风险投资；capital punishment = 死刑。",
    },
    sentences: [
      {
        source: "考研英语二 · 商业与创业阅读考点",
        en: "Early-stage startups often lack the patient capital required to commercialize breakthroughs from university labs.",
        zh: "初创企业往往缺乏将高校实验室突破转化为商业产品所需的耐心资本。",
        focus: "capital = 资本、资金",
      },
    ],
  },
  champion: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 冠军",
      exam: "v. 捍卫，大力倡导 / n. 拥护者",
      tip: "考研英语一极爱考动词 champion = 大力支持、捍卫（某项改革/权利）。",
    },
    sentences: [
      {
        source: "考研英语一 · 公共政策阅读考点",
        en: "Several European mayors have championed car-free historic districts despite fierce resistance from retail lobbies.",
        zh: "尽管遭到零售游说团体的强烈抵制，多位欧洲市长仍大力倡导历史街区无车化。",
        focus: "champion 作动词 = 极力倡导、捍卫",
      },
    ],
  },
  channel: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 频道；海峡",
      exam: "v. 引导，把…导向；输送（资金/精力）",
      tip: "channel A into B = 把资金、精力或情绪引导投入到 B 中。",
    },
    sentences: [
      {
        source: "考研英语一 · 经济与社会阅读考点",
        en: "Public libraries increasingly channel limited budgets into digital literacy programs for older residents.",
        zh: "公共图书馆正越来越多地将有限预算投入面向老年居民的数字素养项目。",
        focus: "channel ... into = 把（资源/精力）导向、投入",
      },
    ],
  },
  charge: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 充电；收费",
      exam: "v. 指控，起诉；赋予…职责 / n. 费用；指控；主管",
      tip: "be charged with 既有“被指控犯有……”也有“被委以……重任”，务必结合语境判断。",
    },
    sentences: [
      {
        source: "考研英语一 · 司法与监管阅读考点",
        en: "An independent commission was charged with evaluating whether automated hiring tools perpetuate gender bias.",
        zh: "一个独立委员会受命评估自动化招聘工具是否会固化性别偏见。",
        focus: "be charged with = 负有……职责、受命负责",
      },
    ],
  },
  curb: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 路边石，马路牙子",
      exam: "v./n. 遏制，控制，约束（通胀/排放/投机）",
      tip: "curb inflation / emissions / speculative excess 是考研经济与环保阅读极高频动词。",
    },
    sentences: [
      {
        source: "考研英语一 · 政治与经济阅读考点",
        en: "Without transparent oversight, market incentives alone are rarely sufficient to curb speculative excess.",
        zh: "若缺乏透明监管，仅靠市场激励往往不足以遏制过度投机。",
        focus: "curb = 抑制、遏制",
      },
    ],
  },
  claim: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. 声称，宣称",
      exam: "v. 夺去（生命）；索赔；要求获得 / n. 主张；索赔",
      tip: "claim lives = 夺去生命；lay claim to = 声称拥有对……的权利。",
    },
    sentences: [
      {
        source: "考研英语一 · 医学与公共安全考点",
        en: "Extreme summer heatwaves now claim thousands of preventable lives each year across poorly insulated cities.",
        zh: "如今，极端夏季热浪每年在隔热条件差的城市夺去数千条本可挽救的生命。",
        focus: "claim lives = 夺去生命",
      },
    ],
  },
  climate: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 气候",
      exam: "n. 社会风气，氛围，环境趋势",
      tip: "political/economic/cultural climate 在真题里均指“政治/经济/文化氛围或大环境”。",
    },
    sentences: [
      {
        source: "考研英语一 · 文化与社会阅读考点",
        en: "In a polarized media climate, nuanced scientific findings are frequently reduced to sensational headlines.",
        zh: "在高度极化的媒体氛围下，严谨细致的科学发现常常被简化为耸人听闻的标题。",
        focus: "media climate = 媒体大环境、舆论氛围",
      },
    ],
  },
  command: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v./n. 命令，指挥",
      exam: "v. 赢得（尊重）；博得；居高临下 / n. 掌握，运用能力",
      tip: "command high prices = 卖出高价；have a good command of = 熟练掌握。",
    },
    sentences: [
      {
        source: "考研英语一 · 商业与人才阅读考点",
        en: "Graduates who combine statistical literacy with clear writing continue to command a premium in the job market.",
        zh: "兼具统计素养与清晰写作能力的毕业生，在就业市场上依然能获得薪资溢价。",
        focus: "command a premium = 赢得溢价、卖出高价",
      },
    ],
  },
  commit: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. 犯（错/罪）",
      exam: "v. 承诺，致力于；投入（资金/资源）",
      tip: "commit oneself to (doing) sth. = 致力于……；commit resources to = 向……投入资源。",
    },
    sentences: [
      {
        source: "考研英语二 · 企业战略阅读考点",
        en: "Boards are reluctant to commit capital to multi-year green transitions when quarterly earnings dominate evaluations.",
        zh: "当季度盈利主导考核时，董事会往往不愿将资金投入历时多年的绿色转型。",
        focus: "commit capital to = 向……投入资金",
      },
    ],
  },
  compromise: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v./n. 妥协，折中",
      exam: "v. 损害，危及，使陷入风险",
      tip: "考研阅读超高频陷阱！compromise safety / privacy / integrity 意为“危及安全/损害隐私/破坏完整性”，而非“妥协”！",
    },
    sentences: [
      {
        source: "考研英语一 · 科技安全阅读考点",
        en: "Rushing medical algorithms to market without independent validation could seriously compromise patient safety.",
        zh: "未经独立验证就匆忙将医疗算法推向市场，可能会严重危及患者安全。",
        focus: "compromise = 危及、损害（高频负向动词义）",
      },
    ],
  },
  conduct: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 实施，进行（调查/实验）",
      exam: "n. 行为举止，操守 / v. 传导（热/电）；指挥",
      tip: "动词重音在后 /kənˈdʌkt/，名词重音在前 /ˈkɒndʌkt/（code of conduct = 行为准则）。",
    },
    sentences: [
      {
        source: "考研英语一 · 职业伦理阅读考点",
        en: "Professional associations revised their codes of conduct after several high-profile data fabrication scandals.",
        zh: "在几起备受关注的数据造假丑闻曝光后，行业协会修订了其行为准则。",
        focus: "code of conduct = 行为规范、职业操守",
      },
    ],
  },
  content: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 内容，目录",
      exam: "adj. 满足的，甘愿的 / v. 使满足",
      tip: "be content to do sth. = 满足于做某事；注意与 context（语境）区分。",
    },
    sentences: [
      {
        source: "考研英语一 · 职场与消费阅读考点",
        en: "Many mid-career professionals are no longer content to trade personal autonomy for a prestigious corporate title.",
        zh: "许多职业中期的专业人士不再甘愿用个人自主权去换取光鲜的企业头衔。",
        focus: "be content to do = 满足于、甘愿做某事",
      },
    ],
  },
  context: {
    tags: ["阅读高频"],
    sentences: [
      {
        source: "考研英语一 · 历史与文化阅读考点",
        en: "Isolated statistics can easily mislead voters when stripped of their historical and institutional context.",
        zh: "孤立的统计数据一旦脱离其历史与制度语境，就极易误导选民。",
        focus: "in/out of context = 结合/脱离语境",
      },
    ],
  },
  contract: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 合同，契约",
      exam: "v. 收缩，萎缩；感染（疾病）；订立合同",
      tip: "经济文章中 contract 作动词高频表“（经济/市场）收缩、萎缩”，反义词为 expand。",
    },
    sentences: [
      {
        source: "考研英语二 · 宏观经济阅读考点",
        en: "Manufacturing output began to contract sharply as borrowing costs rose and export orders cooled.",
        zh: "随着借贷成本上升和出口订单降温，制造业产出开始急剧收缩。",
        focus: "contract 作动词 = 收缩、萎缩",
      },
    ],
  },
  count: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. 数数，计算",
      exam: "v. 重要，有价值；被算作 / n. 罪状，论点",
      tip: "count for much/little = 很有/毫无价值；what counts is... = 重要的是……。",
    },
    sentences: [
      {
        source: "考研英语一 · 教育评价阅读考点",
        en: "Standardized metrics measure what is easy to tabulate, yet often overlook what actually counts in classrooms.",
        zh: "标准化指标衡量的只是易于列表统计的东西，却常常忽略课堂上真正重要的东西。",
        focus: "count = 重要、算数",
      },
    ],
  },
  course: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 课程",
      exam: "n. 进程，发展方向；方针，做法",
      tip: "in the course of = 在……过程中；change course = 改变方针；run its course = 顺其自然发展。",
    },
    sentences: [
      {
        source: "考研英语一 · 社会变迁阅读考点",
        en: "A single landmark court ruling can alter the course of public debate for decades.",
        zh: "一项具有里程碑意义的法院裁决，可能会在数十年间改变公共辩论的走向。",
        focus: "the course of = ……的进程与走向",
      },
    ],
  },
  court: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 法院；球场",
      exam: "v. 招致（风险/批评）；极力讨好，争取（支持）",
      tip: "court controversy / disaster = 招致争议/自招祸患；court voters = 极力拉拢选民。",
    },
    sentences: [
      {
        source: "考研英语一 · 媒体与政治阅读考点",
        en: "Streaming platforms increasingly court younger audiences with short-form drama rather than slow-burn documentaries.",
        zh: "流媒体平台正越来越多地用短剧而非慢节奏纪录片来讨好年轻观众。",
        focus: "court 作动词 = 极力迎合、争取",
      },
    ],
  },
  credit: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 信用；信用卡；学分",
      exam: "n. 功劳，赞扬 / v. 把…归功于；相信",
      tip: "give credit to = 给予认可/赞扬；credit A with B = 把 B 归功于 A。",
    },
    sentences: [
      {
        source: "考研英语一 · 科研评价阅读考点",
        en: "Collaborative science struggles to assign fair credit when hundreds of researchers contribute to a single paper.",
        zh: "当数百名研究人员共同完成一篇论文时，协作科学很难公平地分配学术功劳。",
        focus: "credit = 功劳、贡献认可",
      },
    ],
  },
  critical: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "adj. 批评的，挑剔的",
      exam: "adj. 至关重要的；危急的；审慎评判的",
      tip: "be critical of = 批评……；be critical to = 对……至关重要，注意介词搭配截然不同！",
    },
    sentences: [
      {
        source: "考研英语一 · 基础设施阅读考点",
        en: "Reliable grid storage has become critical to integrating intermittent wind and solar power.",
        zh: "可靠的电网储能已成为整合间歇性风电和太阳能的关键所在。",
        focus: "be critical to = 对……至关重要",
      },
    ],
  },
  current: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "adj. 当前的，现行的",
      exam: "n. 水流，气流，电流；社会思潮，趋势",
      tip: "cultural/political current = 文化/政治思潮；go against the current = 逆潮流而动。",
    },
    sentences: [
      {
        source: "考研英语一 · 思想文化阅读考点",
        en: "The essay traces a quieter intellectual current that questioned unchecked industrial growth as early as 1900.",
        zh: "这篇文章追溯了一股更为温和的思想暗流，它早在 1900 年就对无节制的工业增长提出了质疑。",
        focus: "intellectual current = 思想潮流、思潮",
      },
    ],
  },
  decline: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v./n. 下降，衰退",
      exam: "v. 婉言谢绝，拒绝",
      tip: "decline to do sth. = 婉拒做某事；in decline = 处于衰落之中。",
    },
    sentences: [
      {
        source: "考研英语一 · 媒体与商业阅读考点",
        en: "Several senior editors declined to endorse the merger, citing concerns over editorial independence.",
        zh: "几位资深编辑以担忧编辑独立性为由，婉拒支持此次并购。",
        focus: "decline to do = 婉拒做某事",
      },
    ],
  },
  default: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 系统默认设置",
      exam: "v./n. 违约，拖欠债务；不履行义务",
      tip: "by default = 默认情况下；default on a loan = 贷款违约。",
    },
    sentences: [
      {
        source: "考研英语二 · 金融与消费阅读考点",
        en: "Rising tuition and stagnant entry-level wages pushed more borrowers to default on their student loans.",
        zh: "不断上涨的学费与停滞的起薪迫使更多借款人在助学贷款上出现违约。",
        focus: "default on = 拖欠、违约",
      },
    ],
  },
  defer: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 推迟，延期",
      exam: "v. (to) 听从，遵从，尊重（权威/判断）",
      tip: "defer to sb.'s judgment = 尊重/服从某人的判断；defer payment = 延期付款。",
    },
    sentences: [
      {
        source: "考研英语一 · 司法与制度阅读考点",
        en: "Courts traditionally defer to technical agencies when statutory language leaves room for expert interpretation.",
        zh: "当法条措辞留有专业解释空间时，法院历来会尊重技术监管机构的判断。",
        focus: "defer to = 遵从、尊重（权威意见）",
      },
    ],
  },
  deliver: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. 递送，派送（快递）",
      exam: "v. 兑现（承诺/成果）；发表（演讲）；接生",
      tip: "deliver on a promise = 兑现承诺；deliver tangible results = 产出切实成果。",
    },
    sentences: [
      {
        source: "考研英语一 · 科技投资阅读考点",
        en: "Investors are losing patience with ambitious software pledges that fail to deliver measurable productivity gains.",
        zh: "对于那些未能带来可衡量生产率提升的宏大软件承诺，投资者正逐渐失去耐心。",
        focus: "deliver gains/results = 带来/兑现成果",
      },
    ],
  },
  demand: {
    tags: ["阅读高频"],
    sentences: [
      {
        source: "考研英语二 · 劳动力市场阅读考点",
        en: "Surging demand for eldercare workers is forcing policymakers to rethink immigration and vocational training.",
        zh: "对养老护理人员激增的需求，正迫使政策制定者重新审视移民与职业培训政策。",
        focus: "demand for = 对……的需求",
      },
    ],
  },
  desert: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 沙漠",
      exam: "v. 抛弃，背弃，离弃 / n. [pl.] 应得的赏罚",
      tip: "作动词读 /dɪˈzɜːt/，表“抛弃”；注意与 dessert（甜点）拼写区分。",
    },
    sentences: [
      {
        source: "考研英语一 · 城镇与人口阅读考点",
        en: "Young families began to desert coastal towns once seasonal tourism replaced stable year-round employment.",
        zh: "一旦季节性旅游业取代了稳定的全年就业岗位，年轻家庭便开始离开沿海小镇。",
        focus: "desert 作动词 = 抛弃、离开",
      },
    ],
  },
  develop: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. 发展，开发",
      exam: "v. 患上（疾病）；逐渐养成（习惯）；冲洗（胶片）",
      tip: "develop a disease / symptom / habit 是考研医学与心理类文章的极高频用法。",
    },
    sentences: [
      {
        source: "考研英语一 · 医学与睡眠阅读考点",
        en: "Shift workers who suffer chronic sleep disruption are significantly more likely to develop metabolic disorders.",
        zh: "长期睡眠紊乱的倒班工人患上代谢疾病的风险显著更高。",
        focus: "develop a disorder = 患上疾病",
      },
    ],
  },
  digest: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 消化（食物）",
      exam: "v. 领会，消化吸收（信息）/ n. 文摘，摘要",
      tip: "digest complex information = 彻底理解消化复杂信息。",
    },
    sentences: [
      {
        source: "考研英语一 · 认知与阅读考点",
        en: "Constant notifications fragment attention, leaving readers little quiet time to digest dense arguments.",
        zh: "接连不断的推送打碎了注意力，让读者几乎没有安静的时间去消化严密的论证。",
        focus: "digest arguments = 领会、消化论点",
      },
    ],
  },
  discipline: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 纪律，自律",
      exam: "n. 学科，专业领域 / v. 管教，处罚",
      tip: "academic discipline = 学术学科；cross-disciplinary = 跨学科的。",
    },
    sentences: [
      {
        source: "考研英语一 · 高等教育阅读考点",
        en: "Climate modeling requires close collaboration across disciplines that historically spoke very different languages.",
        zh: "气候建模需要多个学科之间的紧密协作，而这些学科在历史上各自使用截然不同的学术语言。",
        focus: "discipline = 学科（学术语境高频义）",
      },
    ],
  },
  discount: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 折扣 / v. 打折",
      exam: "v. 忽视，低估，认为…不重要",
      tip: "考研阅读神坑词！discount a possibility / evidence = 忽视/轻视某种可能性或证据，不是“打折”！",
    },
    sentences: [
      {
        source: "考研英语一 · 决策与心理阅读考点",
        en: "Behavioral economists observe that people systematically discount distant health risks in favor of immediate convenience.",
        zh: "行为经济学家观察到，人们往往为了眼前的便利而系统性地低估遥远的健康风险。",
        focus: "discount = 低估、不予重视",
      },
    ],
  },
  dismiss: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. 解雇，解散",
      exam: "v. 不予考虑，驳回，轻视（观点/担忧）",
      tip: "dismiss A as B = 把 A 轻描淡写地斥为 B（作者/反方态度题高频信号词）。",
    },
    sentences: [
      {
        source: "考研英语一 · 科技争论阅读考点",
        en: "Critics were too quick to dismiss the pilot study as anecdotal before its five-year follow-up data arrived.",
        zh: "在五年随访数据出炉前，批评者就草率地将这项先导研究斥为个案轶事而不予理会。",
        focus: "dismiss ... as = 将……斥为/轻视",
      },
    ],
  },
  domestic: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "adj. 国内的，本国的",
      exam: "adj. 家庭的，家务的；驯养的",
      tip: "domestic labor / chores = 家务劳动；domestic market = 国内市场。",
    },
    sentences: [
      {
        source: "考研英语二 · 社会与性别阅读考点",
        en: "Even as women entered full-time professions in record numbers, unpaid domestic labor remained unevenly shared.",
        zh: "即便进入全职行业的女性人数创下新高，无偿家务劳动的分担依然极不均衡。",
        focus: "domestic labor = 家务劳动",
      },
    ],
  },
  draft: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 草稿 / v. 起草",
      exam: "v. 征募，抽调 / n. 汇票；穿堂风",
      tip: "draft legislation = 起草法案；be drafted into = 被征召/抽调加入。",
    },
    sentences: [
      {
        source: "考研英语一 · 立法与治理阅读考点",
        en: "Lawmakers struggled to draft clear liability rules for autonomous vehicles without stalling domestic innovation.",
        zh: "立法者很难在不妨碍本土创新的前提下，为自动驾驶汽车起草清晰的责任认定规则。",
        focus: "draft rules = 起草规则/法案",
      },
    ],
  },
  drive: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. 驾驶，开车",
      exam: "v. 驱动，推动；迫使 / n. 强烈欲望；运动，攻势",
      tip: "drive growth / inflation = 推高增长/通胀；a drive to do = 推动某事的运动或内驱力。",
    },
    sentences: [
      {
        source: "考研英语二 · 商业与创新阅读考点",
        en: "Demographic shifts, rather than short-term subsidies, will ultimately drive the next wave of healthcare innovation.",
        zh: "最终推动下一波医疗创新的，将是人口结构变化而非短期补贴。",
        focus: "drive = 驱动、推动",
      },
    ],
  },
  effect: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 影响，效果",
      exam: "v. 实现，促使发生 / n. [pl.] 个人财物",
      tip: "effect change / reform = 促成变革/实现改革（动词义极易与 affect 混淆）。",
    },
    sentences: [
      {
        source: "考研英语一 · 社会改革阅读考点",
        en: "Grassroots coalitions proved that sustained local organizing can effect lasting policy change.",
        zh: "草根联盟证明，持续的地方组织行动能够促成持久的政策变革。",
        focus: "effect 作动词 = 实现、促成",
      },
    ],
  },
  employ: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. 雇佣",
      exam: "v. 采用，运用（方法/技术）",
      tip: "employ a strategy / technique = 采用某种策略/技术（考研写作与阅读皆高频）。",
    },
    sentences: [
      {
        source: "考研英语一 · 科研方法阅读考点",
        en: "Archaeologists now employ satellite imagery to map buried trade routes without disturbing fragile sites.",
        zh: "考古学家如今采用卫星影像来绘制地下商道地图，而无需破坏脆弱的遗址。",
        focus: "employ = 运用、采用",
      },
    ],
  },
  endorse: {
    tags: ["高频必考", "态度题词"],
    sentences: [
      {
        source: "考研英语一 · 公共舆论阅读考点",
        en: "The editorial board stopped short of endorsing the tax proposal, urging lawmakers to refine its exemptions.",
        zh: "编委会并未明确支持该税收提案，而是敦促立法者完善其中的豁免条款。",
        focus: "endorse = 公开支持、赞同（态度题正向信号词）",
      },
    ],
  },
  engage: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. 订婚；吸引",
      exam: "v. 参与，从事；聘用；与…建立联系",
      tip: "engage in = 参与、从事；engage with = 与……深入互动/探讨。",
    },
    sentences: [
      {
        source: "考研英语一 · 公共教育阅读考点",
        en: "Museums are redesigning exhibitions so visitors actively engage with historical evidence instead of passively reading plaques.",
        zh: "博物馆正重新设计展览，使参观者主动与历史证据互动，而非被动阅读展板。",
        focus: "engage with = 深入参与、与……互动",
      },
    ],
  },
  entertain: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 娱乐，款待",
      exam: "v. 怀有，考虑（想法/疑虑/可能性）",
      tip: "entertain an idea / doubt / notion = 考虑某个想法 / 心存疑虑，考研阅读高频熟词僻义！",
    },
    sentences: [
      {
        source: "考研英语一 · 科学思想阅读考点",
        en: "For decades, orthodox geologists refused to entertain the idea that entire continents could drift across oceans.",
        zh: "几十年来，正统地质学家一直拒绝考虑整个大陆可能在大洋上漂移的观点。",
        focus: "entertain an idea = 考虑、接受（某种想法）",
      },
    ],
  },
  exercise: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v./n. 锻炼；练习",
      exam: "v. 行使（权力/权利）；运用（克制/判断）",
      tip: "exercise restraint / caution / authority = 保持克制 / 谨慎行事 / 行使权力。",
    },
    sentences: [
      {
        source: "考研英语一 · 法律与伦理阅读考点",
        en: "Journalists must exercise particular caution when citing anonymous sources during fast-moving crises.",
        zh: "记者在快速演变的危机中引用匿名消息源时，必须格外谨慎。",
        focus: "exercise caution = 保持谨慎、审慎行事",
      },
    ],
  },
  exploit: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 剥削，压榨（贬义）",
      exam: "v. 开发，充分利用（中性）/ n. 功绩，壮举",
      tip: "务必区分语境：exploit workers 为贬义“剥削”，exploit renewable energy 为中性“开发利用”。",
    },
    sentences: [
      {
        source: "考研英语一 · 商业与科技阅读考点",
        en: "Nimble competitors quickly exploited the gap left by legacy publishers slow to invest in mobile audio.",
        zh: "灵活的竞争对手迅速利用了传统出版商因迟迟不投资移动音频而留下的市场空白。",
        focus: "exploit a gap = 充分利用空白/机会",
      },
    ],
  },
  fabric: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 织物，布料",
      exam: "n. （社会/组织的）基本结构，脉络",
      tip: "the social fabric / fabric of society = 社会结构、社会根基，考研英语一高频隐喻词。",
    },
    sentences: [
      {
        source: "考研英语一 · 社会学阅读考点",
        en: "Closing neighborhood post offices and civic halls can quietly fray the social fabric of rural towns.",
        zh: "关闭社区邮局和市民礼堂，会悄然磨损乡村城镇的社会纽带与结构。",
        focus: "social fabric = 社会结构、社会纽带",
      },
    ],
  },
  faculty: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 全体教员；院系",
      exam: "n. （身心的）官能，天赋能力",
      tip: "mental/critical faculties = 心智能力、思辨能力。",
    },
    sentences: [
      {
        source: "考研英语一 · 认知科学阅读考点",
        en: "Over-reliance on turn-by-turn navigation may gradually dull our spatial faculty for building mental maps.",
        zh: "过度依赖逐向导航，可能会逐渐削弱我们在脑中构建心理地图的空间能力。",
        focus: "spatial faculty = 空间认知官能",
      },
    ],
  },
  fashion: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 时尚，流行",
      exam: "n. 方式，样子 / v. 塑造，制作",
      tip: "in a ... fashion = 以某种方式；fashion A into B = 把 A 打造成 B。",
    },
    sentences: [
      {
        source: "考研英语一 · 文化与设计阅读考点",
        en: "The committee sought to fashion a workable compromise out of three competing regulatory drafts.",
        zh: "委员会试图从三份相互竞争的监管草案中打造出一项可行的折中方案。",
        focus: "fashion 作动词 = 打造、塑造",
      },
    ],
  },
  figure: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 数字；身材",
      exam: "n. 重要人物 / v. 认为，估计；扮演角色（in）",
      tip: "figure prominently in = 在……中占据突出地位；figure out = 弄明白。",
    },
    sentences: [
      {
        source: "考研英语一 · 社会与文化阅读考点",
        en: "Affordable childcare now figures prominently in debates over national productivity and workforce participation.",
        zh: "可负担的托育服务如今在关于国家生产率与劳动力参与率的讨论中占据突出地位。",
        focus: "figure prominently in = 在……中扮演重要角色",
      },
    ],
  },
  fine: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "adj. 美好的，晴朗的",
      exam: "n./v. 罚款 / adj. 细微的，精微的",
      tip: "a fine line / distinction = 微妙的界限/细微差别；heavy fines = 巨额罚款。",
    },
    sentences: [
      {
        source: "考研英语一 · 法律与伦理阅读考点",
        en: "Regulators must draw a fine distinction between persuasive advertising and deceptive manipulation.",
        zh: "监管机构必须在有说服力的广告与欺骗性操纵之间划出细微的界限。",
        focus: "fine distinction = 细微差别",
      },
    ],
  },
  firm: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "adj. 坚固的，坚定的",
      exam: "n. 公司，事务所",
      tip: "考研英语二商业篇几乎每篇都用 firm 替换 company（law firm / consulting firm）。",
    },
    sentences: [
      {
        source: "考研英语二 · 企业管理阅读考点",
        en: "Mid-sized firms often outperform larger rivals because they can test new workflows without bureaucratic delays.",
        zh: "中型企业常常表现优于规模更大的对手，因为它们无需经历官僚延误就能测试新流程。",
        focus: "firm = 公司、企业",
      },
    ],
  },
  fuel: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 燃料",
      exam: "v. 助长，刺激，加剧（争议/增长/通胀）",
      tip: "fuel speculation / resentment / growth = 助长猜测/加剧不满/推动增长。",
    },
    sentences: [
      {
        source: "考研英语一 · 经济与舆论阅读考点",
        en: "Opaque pricing algorithms have fueled public skepticism toward dynamic ticketing in live entertainment.",
        zh: "不透明的定价算法加剧了公众对现场演出动态票价的怀疑。",
        focus: "fuel = 助长、加剧",
      },
    ],
  },
  give: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 给，给予",
      exam: "v. 屈服，让步（give way）；产生；派生词 given = prep. 鉴于，考虑到",
      tip: "考研高频介词用法 given that... = 考虑到……；give rise to = 引发；give way to = 让位于。",
    },
    sentences: [
      {
        source: "考研英语一 · 逻辑衔接高频考点",
        en: "Given the high fixed costs of rail maintenance, private operators rarely serve sparsely populated routes profitably.",
        zh: "考虑到铁路维护的高昂固定成本，私营运营商很少能在人口稀少的线路上盈利。",
        focus: "Given + n. = 鉴于、考虑到（give 过去分词作高频介词）",
      },
    ],
  },
  grant: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 授予，准予",
      exam: "n. 政府拨款，科研资助 / v. 姑且承认",
      tip: "take ... for granted = 视作理所当然；research grant = 科研资助基金。",
    },
    sentences: [
      {
        source: "考研英语一 · 科研制度阅读考点",
        en: "Competitive grant panels tend to reward incremental safe proposals over high-risk exploratory science.",
        zh: "竞争性基金评审委员会往往更青睐稳妥渐进的方案，而非高风险的探索性科学。",
        focus: "grant = （科研/政府）资助拨款",
      },
    ],
  },
  grave: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 坟墓",
      exam: "adj. 严重的，严峻的；庄重的",
      tip: "grave consequences / concern = 严重后果/深切忧虑。",
    },
    sentences: [
      {
        source: "考研英语一 · 公共安全阅读考点",
        en: "Underfunding local water infrastructure carries grave long-term consequences for public health.",
        zh: "对地方供水基础设施投入不足，会给公共卫生带来严峻的长期后果。",
        focus: "grave = 严峻的、严重的",
      },
    ],
  },
  ground: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 地面，土地",
      exam: "n. [常 pl.] 理由，依据；领域 / v. 以…为基础；使停飞",
      tip: "on the grounds of/that = 以……为理由；common ground = 共同立场；be grounded in = 扎根于。",
    },
    sentences: [
      {
        source: "考研英语一 · 法律与伦理阅读考点",
        en: "The appeal was rejected on the ground that the plaintiff had failed to demonstrate direct financial harm.",
        zh: "上诉因原告未能证明直接经济损害而被驳回。",
        focus: "on the ground that = 基于……理由",
      },
    ],
  },
  harbor: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 港口，海港",
      exam: "v. 怀有（疑虑/怨恨）；庇护，窝藏",
      tip: "harbor doubts / illusions / resentment = 心存疑虑/抱有幻想/怀恨在心。",
    },
    sentences: [
      {
        source: "考研英语一 · 心理与社会阅读考点",
        en: "Even enthusiastic early adopters still harbor quiet doubts about entrusting medical diagnoses entirely to software.",
        zh: "即便是最热衷尝鲜的早期用户，对于把医疗诊断完全托付给软件依然心存隐忧。",
        focus: "harbor doubts = 心存疑虑",
      },
    ],
  },
  hold: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. 拿住，举办",
      exam: "v. 认为，主张；适用，成立（hold true）",
      tip: "hold that... = 认为/主张……；hold up = 站得住脚/经受检验；hold true = 成立。",
    },
    sentences: [
      {
        source: "考研英语一 · 学术观点阅读考点",
        en: "Traditional models hold that higher wages automatically trigger inflation, yet recent labor data complicate that view.",
        zh: "传统模型主张更高工资会自动引发通胀，但近期的劳动力数据让这一观点变得复杂。",
        focus: "hold that = 认为、主张",
      },
    ],
  },
  house: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 房子，住宅",
      exam: "v. 收藏，安置，容纳 / n. 议院；出版社",
      tip: "publishing house = 出版社；house a collection = 收藏/容纳藏品。",
    },
    sentences: [
      {
        source: "考研英语一 · 文化机构阅读考点",
        en: "The renovated warehouse now houses both a regional design archive and an open community workshop.",
        zh: "翻新后的仓库如今同时容纳了一个区域设计档案馆和一个开放式社区工坊。",
        focus: "house 作动词 = 容纳、收藏、安置",
      },
    ],
  },
  impact: {
    tags: ["阅读高频", "写作高频"],
    sentences: [
      {
        source: "考研英语二 · 环境与消费阅读考点",
        en: "Transparent carbon labels help consumers compare the hidden environmental impact of everyday purchases.",
        zh: "透明的碳排放标签有助于消费者比较日常购物背后隐含的环境影响。",
        focus: "impact on / environmental impact",
      },
    ],
  },
  implement: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 实施，贯彻",
      exam: "n. 工具，器具",
      tip: "动词表“落实政策/改革”，名词指“农具/器械”（archaeological implements）。",
    },
    sentences: [
      {
        source: "考研英语一 · 政策执行阅读考点",
        en: "Ambitious climate laws mean little unless municipal governments possess the staffing to implement them.",
        zh: "除非地方政府具备足够人手加以落实，否则再宏大的气候法案也意义寥寥。",
        focus: "implement = 贯彻、落实",
      },
    ],
  },
  impose: {
    tags: ["阅读高频"],
    sentences: [
      {
        source: "考研英语一 · 监管与贸易阅读考点",
        en: "Critics argue that sweeping tariffs impose hidden costs on domestic households as well as foreign exporters.",
        zh: "批评者认为，全面加征关税不仅打击外国出口商，也给本国家庭强加了隐性成本。",
        focus: "impose A on B = 将 A 强加于 B",
      },
    ],
  },
  industry: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 工业；行业",
      exam: "n. 勤奋，勤勉（形容词 industrious）",
      tip: "注意 industrious（勤奋的）与 industrial（工业的）的词形辨析！",
    },
    sentences: [
      {
        source: "考研英语二 · 产业转型阅读考点",
        en: "The publishing industry has spent two decades adapting its revenue model to digital subscriptions.",
        zh: "出版业花了二十年时间，将其营收模式调整为数字订阅制。",
        focus: "publishing industry = 出版行业",
      },
    ],
  },
  inform: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 通知，告知",
      exam: "v. 影响，为…提供依据，贯穿于",
      tip: "考研英语一极高频熟词僻义！inform policy / decisions = 为政策/决策提供依据并产生深层影响。",
    },
    sentences: [
      {
        source: "考研英语一 · 科学政策阅读考点",
        en: "Longitudinal health surveys should inform urban zoning decisions rather than sit unread in academic journals.",
        zh: "长期健康追踪调查应当为城市分区规划提供依据，而不是束之高阁在学术期刊里无人问津。",
        focus: "inform decisions = 为决策提供依据、塑造决策",
      },
    ],
  },
  institution: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 机构，学院",
      exam: "n. 制度，习俗惯例",
      tip: "social / democratic / marriage institution 均译为“社会/民主/婚姻制度”，而非“机构”。",
    },
    sentences: [
      {
        source: "考研英语一 · 社会制度阅读考点",
        en: "Eroding trust in public institutions makes it far harder for societies to coordinate responses during emergencies.",
        zh: "对公共制度与机构信任度的流失，使社会在突发危机期间更难协同应对。",
        focus: "institution = 制度 / 公共机构",
      },
    ],
  },
  interest: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 兴趣",
      exam: "n. 利益，利害关系；利息；股权 / v. 使关注",
      tip: "vested interests = 既得利益集团；in the public interest = 符合公共利益；interest rate = 利率。",
    },
    sentences: [
      {
        source: "考研英语一 · 经济政治阅读考点",
        en: "Entrenched commercial interests often lobby quietly to dilute consumer protection rules before they take effect.",
        zh: "根深蒂固的商业利益集团常常在消费者保护法规生效前暗中游说，以削弱其约束力。",
        focus: "commercial interests = 商业利益集团",
      },
    ],
  },
  issue: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 问题，议题",
      exam: "v. 颁布，签发，发行 / n. 期刊（一期）",
      tip: "issue a warning / guideline = 发布警告/指南；at issue = 处于争论焦点的。",
    },
    sentences: [
      {
        source: "考研英语一 · 监管与法律阅读考点",
        en: "Central banks rarely issue explicit forward pledges unless inflation expectations threaten to become unanchored.",
        zh: "除非通胀预期面临失控风险，否则各国央行很少发布明确的前瞻性承诺。",
        focus: "issue 作动词 = 发布、签发",
      },
    ],
  },
  justify: {
    tags: ["高频必考", "写作高频"],
    sentences: [
      {
        source: "考研英语一 · 商业伦理阅读考点",
        en: "Convenience alone cannot justify collecting granular location histories from millions of unaware commuters.",
        zh: "仅凭便利性，并不足以证明在数百万通勤者不知情的情况下收集精细位置记录是正当的。",
        focus: "justify doing = 证明……正当合理",
      },
    ],
  },
  label: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 标签",
      exam: "v. 把…贴标签，归类为（常含贬义/片面化）",
      tip: "label A as B = 把 A 简单贴上 B 的标签。",
    },
    sentences: [
      {
        source: "考研英语一 · 舆论与社会阅读考点",
        en: "Dismissing skeptical voters by labeling them anti-science rarely persuades anyone to embrace new policies.",
        zh: "通过给持怀疑态度的选民贴上“反科学”标签来敷衍他们，很少能说服任何人接受新政策。",
        focus: "label sb. ... = 给某人贴标签",
      },
    ],
  },
  lag: {
    tags: ["高频必考"],
    sentences: [
      {
        source: "考研英语一 · 科技与法律阅读考点",
        en: "Legal frameworks inevitably lag behind rapid advances in generative media and synthetic voice technology.",
        zh: "法律框架不可避免地滞后于生成式媒体和合成语音技术的飞速发展。",
        focus: "lag behind = 滞后于、落后于",
      },
    ],
  },
  leverage: {
    tags: ["高频必考", "经济高频"],
    polysemy: {
      common: "n. 杠杆作用",
      exam: "n. 筹码，影响力 / v. 充分利用（优势/资源）",
      tip: "bargaining leverage = 谈判筹码；leverage existing data = 充分利用现有数据。",
    },
    sentences: [
      {
        source: "考研英语二 · 职场与商业阅读考点",
        en: "Specialized engineers gained unprecedented bargaining leverage once remote work opened access to global employers.",
        zh: "一旦远程办公打通了面向全球雇主的渠道，专业工程师便获得了前所未有的谈判筹码。",
        focus: "bargaining leverage = 议价筹码",
      },
    ],
  },
  maintain: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. 维持，保养",
      exam: "v. 坚持认为，主张（观点）",
      tip: "议论文高频熟词僻义！maintain that + 从句 = 坚定主张/认为（尤指面对反对意见时）。",
    },
    sentences: [
      {
        source: "考研英语一 · 学术争鸣阅读考点",
        en: "Defenders of print newspapers maintain that serendipitous discovery across a physical page cannot be replicated by feeds.",
        zh: "纸质报纸的拥护者坚持认为，在实体版面上偶然发现新知的体验是信息流无法复制的。",
        focus: "maintain that = 坚持认为、主张",
      },
    ],
  },
  margin: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 页边空白",
      exam: "n. 利润率；余地，幅度；边缘",
      tip: "profit margin = 利润率；margin for error = 容错空间；by a narrow margin = 以微弱优势。",
    },
    sentences: [
      {
        source: "考研英语二 · 零售与商业阅读考点",
        en: "Independent bookstores operate on razor-thin margins, leaving little buffer against sudden rent increases.",
        zh: "独立书店在极其微薄的利润率下运营，几乎没有抵御租金骤涨的缓冲余地。",
        focus: "margin = 利润率、余地",
      },
    ],
  },
  measure: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. 测量",
      exam: "n. 措施，举措；衡量标准；程度",
      tip: "take measures = 采取措施；in large measure = 在很大程度上；beyond measure = 无可估量。",
    },
    sentences: [
      {
        source: "考研英语一 · 公共治理阅读考点",
        en: "Temporary relief measures can soften an economic shock, yet structural reform is needed to sustain recovery.",
        zh: "临时纾困措施可以缓冲经济冲击，但要维持复苏仍需结构性改革。",
        focus: "measures = 措施、举措",
      },
    ],
  },
  merit: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 优点，价值",
      exam: "v. 值得，应得 / n. [pl.] 是非曲直，实质优劣",
      tip: "on its own merits = 就事论事地、凭自身价值；merit serious consideration = 值得认真考虑。",
    },
    sentences: [
      {
        source: "考研英语一 · 评价与决策阅读考点",
        en: "Each proposal should be judged on its empirical merits rather than the prestige of the institution behind it.",
        zh: "每项提案都应依据其实证价值来评判，而非其背后机构的声望。",
        focus: "on its merits = 依据其实质价值",
      },
    ],
  },
  minute: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 分钟",
      exam: "adj. 微小的，详尽的 / n. [pl.] 会议纪要",
      tip: "作形容词读 /maɪˈnjuːt/，意为“极其微小的、细致入微的”；minutes of a meeting = 会议纪要。",
    },
    sentences: [
      {
        source: "考研英语一 · 科学观测阅读考点",
        en: "Modern sensors can detect minute fluctuations in air quality long before residents notice any haze.",
        zh: "现代传感器早在居民察觉雾霾之前，就能探测到空气质量的微小波动。",
        focus: "minute (adj.) = 极其微小的",
      },
    ],
  },
  modest: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "adj. 谦虚的",
      exam: "adj. 适度的，不大的，有限的（收益/涨幅/规模）",
      tip: "modest gains / increase / budget = 温和有限的增长/不大的预算，考研阅读数据句超高频词！",
    },
    sentences: [
      {
        source: "考研英语二 · 教育实证阅读考点",
        en: "The nationwide tutoring initiative produced only modest gains in math scores despite billions in public spending.",
        zh: "尽管公共财政投入了数十亿美元，这项全国性辅导计划在数学成绩上仅带来了有限的提升。",
        focus: "modest gains = 有限的、温和的提升",
      },
    ],
  },
  note: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 笔记；便条",
      exam: "v. 指出，注意到 / n. 纸币；基调，语气",
      tip: "of note = 值得注意的；strike a cautious note = 定下谨慎的基调。",
    },
    sentences: [
      {
        source: "考研英语一 · 学术综述阅读考点",
        en: "The authors note that cross-country averages often conceal stark disparities between urban and rural regions.",
        zh: "作者指出，跨国平均值常常掩盖了城乡地区之间的悬殊差距。",
        focus: "note 作动词 = 指出、特别提到",
      },
    ],
  },
  novel: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 长篇小说",
      exam: "adj. 新颖的，新奇的，前所未有的",
      tip: "novel approach / material / pathogen = 新颖的方法/新型材料/新病原体。",
    },
    sentences: [
      {
        source: "考研英语一 · 科技创新阅读考点",
        en: "Materials scientists have devised a novel coating that reflects solar heat without requiring electrical power.",
        zh: "材料科学家设计出一种新颖的涂层，无需耗电即可反射太阳热量。",
        focus: "novel (adj.) = 新颖的、新型的",
      },
    ],
  },
  object: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 物体；宾语",
      exam: "v. (to) 反对 / n. 目标，目的；对象",
      tip: "object to (doing) sth. 为不及物动词固定搭配，切勿漏掉介词 to。",
    },
    sentences: [
      {
        source: "考研英语一 · 公共争议阅读考点",
        en: "Local residents did not object to renewable energy itself, but to the lack of consultation over turbine siting.",
        zh: "当地居民并不反对可再生能源本身，而是反对在风机选址上缺乏公开协商。",
        focus: "object to = 反对",
      },
    ],
  },
  objective: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "adj. 客观的",
      exam: "n. 目标，目的",
      tip: "考研英语一/二高频双词性：achieve an objective（实现目标）与 objective assessment（客观评估）。",
    },
    sentences: [
      {
        source: "考研英语二 · 管理与决策阅读考点",
        en: "Clear strategic objectives help teams distinguish essential priorities from noisy day-to-day distractions.",
        zh: "清晰的战略目标有助于团队区分核心要务与日常纷扰。",
        focus: "objective (n.) = 目标",
      },
    ],
  },
  obscure: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "adj. 模糊的，晦涩的，鲜为人知的",
      exam: "v. 掩盖，遮蔽，使模糊不清",
      tip: "真题阅读常考动词 obscure = 掩盖真相/使核心问题变得模糊。",
    },
    sentences: [
      {
        source: "考研英语一 · 媒体与分析阅读考点",
        en: "Headline unemployment rates can obscure the reality of workers stuck in precarious part-time jobs.",
        zh: "总体失业率数字往往会掩盖劳动者困于不稳定兼职工作的现实。",
        focus: "obscure 作动词 = 掩盖、遮蔽",
      },
    ],
  },
  observe: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 观察，观测",
      exam: "v. 遵守（法律/规则）；评论，说；庆祝（节日）",
      tip: "考研一词多义代表：observe the law（遵守法律）、observe that...（评论指出）。",
    },
    sentences: [
      {
        source: "考研英语一 · 法律与文化阅读考点",
        en: "Cross-border platforms must observe strict local privacy rules regardless of where their servers are located.",
        zh: "无论服务器设在何处，跨境平台都必须遵守严格的当地隐私法规。",
        focus: "observe rules = 遵守规则",
      },
    ],
  },
  obtain: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 获得，取得",
      exam: "v. （规则、条件、情况）存在，适用，通行",
      tip: "不及物动词熟词僻义：the same conditions obtain = 同样的条件依然适用。",
    },
    sentences: [
      {
        source: "考研英语一 · 学术论证阅读考点",
        en: "The fiscal assumptions that prevailed during low-inflation decades no longer obtain in a tighter rate environment.",
        zh: "在低通胀年代盛行的财政假设，在利率收紧的环境下已不再适用。",
        focus: "obtain (vi.) = 适用、存在",
      },
    ],
  },
  overlook: {
    tags: ["阅读高频", "易混辨析"],
    polysemy: {
      common: "v. 俯瞰，眺望",
      exam: "v. 忽视，忽略；宽容，不计较",
      tip: "与 oversee（监督）极易混淆！overlook 在考研阅读中几乎总表“忽视、遗漏（关键因素）”。",
    },
    sentences: [
      {
        source: "考研英语一 · 城市规划阅读考点",
        en: "Cost-benefit models frequently overlook intangible civic benefits such as neighborhood walkability and quiet.",
        zh: "成本效益模型常常忽视社区步行友好度与宁静氛围等难以量化的公共福祉。",
        focus: "overlook = 忽视、漏掉",
      },
    ],
  },
  passage: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 文章，段落；走廊",
      exam: "n. （法案的）正式通过；（时间的）流逝",
      tip: "the passage of a bill/law = 法案的通过；with the passage of time = 随着时间推移。",
    },
    sentences: [
      {
        source: "考研英语一 · 立法进程阅读考点",
        en: "Following the passage of the consumer repair act, manufacturers must supply spare parts for at least seven years.",
        zh: "在消费者维修权法案通过后，制造商必须至少提供七年的备用零件。",
        focus: "passage of an act = 法案通过",
      },
    ],
  },
  pitch: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 球场；音高",
      exam: "v. 推销，推介（方案）；设定（水平）/ n. 推销辞",
      tip: "sales pitch = 推销说辞；pitch an idea = 推介创意方案。",
    },
    sentences: [
      {
        source: "考研英语二 · 商业与科技阅读考点",
        en: "Startups increasingly pitch automated tutors as affordable complements rather than replacements for human teachers.",
        zh: "初创公司越来越多地将自动化辅导软件定位为人类教师的经济型补充，而非替代品。",
        focus: "pitch A as B = 把 A 推销/定位为 B",
      },
    ],
  },
  plain: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 平原 / adj. 朴素的",
      exam: "adj. 清楚明白的，直白的 / adv. 彻底地，简直",
      tip: "in plain language = 用浅显直白的语言；plain wrong = 完全错误。",
    },
    sentences: [
      {
        source: "考研英语一 · 法律与公众沟通考点",
        en: "Financial disclosures fail their purpose when routine terms are buried in jargon instead of plain language.",
        zh: "当常规条款被埋没在晦涩行话而非直白语言中时，财务信息披露便失去了初衷。",
        focus: "plain language = 通俗直白的语言",
      },
    ],
  },
  pool: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 游泳池，水池",
      exam: "v. 汇集，共享（资源/资金）/ n. 人才库，资源池",
      tip: "talent pool = 人才库；pool resources = 整合共享资源。",
    },
    sentences: [
      {
        source: "考研英语一 · 科研协作阅读考点",
        en: "Regional hospitals decided to pool anonymized clinical data to accelerate rare-disease diagnostics.",
        zh: "多家区域医院决定汇集匿名化临床数据，以加速罕见病诊断。",
        focus: "pool 作动词 = 汇集、共享",
      },
    ],
  },
  pose: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v./n. 摆姿势",
      exam: "v. 造成（威胁/挑战）；提出（问题）；假扮",
      tip: "pose a threat / challenge / risk to = 对……构成威胁/挑战/风险（考研写作阅读超高频）。",
    },
    sentences: [
      {
        source: "考研英语一 · 网络安全阅读考点",
        en: "Deepfake audio poses an acute challenge to voice-based banking verification systems.",
        zh: "深度伪造音频对基于语音的银行身份验证系统构成了严峻挑战。",
        focus: "pose a challenge to = 构成挑战",
      },
    ],
  },
  practice: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 练习，训练",
      exam: "n. 惯例，常规做法；执业（医生/律师）",
      tip: "common/standard practice = 通行惯例；in practice = 在实践中。",
    },
    sentences: [
      {
        source: "考研英语二 · 商业合规阅读考点",
        en: "What was once a standard industry practice of bundling hidden fees is now drawing strict regulatory penalties.",
        zh: "曾经作为行业惯例的捆绑隐性收费做法，如今正招致严厉的监管处罚。",
        focus: "industry practice = 行业惯例、通行做法",
      },
    ],
  },
  present: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 礼物 / adj. 现在的",
      exam: "v. 呈现，造成（难题）；提交；出席（adj.）",
      tip: "present a dilemma / opportunity = 带来两难/机遇；be present in = 存在于。",
    },
    sentences: [
      {
        source: "考研英语一 · 人口与经济阅读考点",
        en: "Longevity gains present both a triumph of modern medicine and a lasting fiscal test for pension systems.",
        zh: "人均寿命的延长既是现代医学的胜利，也给养老金体系带来了持久的财政考验。",
        focus: "present = 呈现、带来（挑战/机遇）",
      },
    ],
  },
  press: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. 按压",
      exam: "n. 新闻界，报刊媒体 / v. 敦促，逼迫",
      tip: "the press = 新闻媒体界；be pressed for time = 时间紧迫；press for reform = 敦促改革。",
    },
    sentences: [
      {
        source: "考研英语一 · 媒体生态阅读考点",
        en: "An independent local press plays an irreplaceable role in scrutinizing municipal budgets and school boards.",
        zh: "独立的地方新闻界在监督市政预算和学区委员会方面发挥着不可替代的作用。",
        focus: "the press = 新闻界、报刊媒体",
      },
    ],
  },
  promise: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v./n. 承诺，保证",
      exam: "n. 前景，潜力 / v. 预示，有希望成为",
      tip: "show/hold great promise = 展现巨大潜力；promising = 有前景的。",
    },
    sentences: [
      {
        source: "考研英语一 · 前沿科技阅读考点",
        en: "Solid-state batteries show considerable promise for long-range aviation, though mass production remains years away.",
        zh: "固态电池在长途航空领域展现出可观的潜力，尽管大规模量产仍需数年时间。",
        focus: "show promise = 展现前景、潜力",
      },
    ],
  },
  prompt: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "adj. 迅速的，及时的",
      exam: "v. 促使，引发，导致 / n. 提示词",
      tip: "prompt sb. to do sth. = 促使某人做某事，考研因果逻辑高频动词。",
    },
    sentences: [
      {
        source: "考研英语一 · 社会热点阅读考点",
        en: "Repeated supply-chain bottlenecks prompted European manufacturers to diversify component sourcing closer to home.",
        zh: "接连出现的供应链瓶颈促使欧洲制造商将零部件采购多元化并转向近岸地区。",
        focus: "prompt sb. to do = 促使某人做某事",
      },
    ],
  },
  prospect: {
    tags: ["高频必考"],
    sentences: [
      {
        source: "考研英语二 · 就业与教育阅读考点",
        en: "Facing uncertain job prospects, more graduates are weighing public-sector stability against startup equity.",
        zh: "面对不确定的就业前景，越来越多毕业生在体制内稳定与创业股权之间权衡。",
        focus: "job prospects = 就业前景",
      },
    ],
  },
  provision: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 供应，提供",
      exam: "n. （法律/合同的）条款，规定；[pl.] 储备物资",
      tip: "under the provisions of = 根据……条款规定，法律类文章必认词。",
    },
    sentences: [
      {
        source: "考研英语一 · 法律条款阅读考点",
        en: "A little-noticed provision in the trade bill requires software vendors to disclose known security flaws within 72 hours.",
        zh: "该贸易法案中一项鲜有人留意的条款规定，软件供应商须在 72 小时内披露已知安全漏洞。",
        focus: "provision = （法律/协议）条款、规定",
      },
    ],
  },
  qualify: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 使具备资格，合格",
      exam: "v. 限定，修饰，使（说法）更严谨有所保留",
      tip: "qualify a statement / claim = 对某项陈述加以限定（避免绝对化），阅读态度题高频！",
    },
    sentences: [
      {
        source: "考研英语一 · 学术写作与论证考点",
        en: "Careful scientists qualify their conclusions by stating the sample limits under which an effect was observed.",
        zh: "严谨的科学家会通过说明观察到该效应的样本局限，对自己的结论加以限定。",
        focus: "qualify conclusions = 限定、修正结论使其更严谨",
      },
    ],
  },
  radical: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "adj. 激进的",
      exam: "adj. 根本的，彻底的 / n. 激进分子",
      tip: "词根 radic = 根；radical reform 既可指“彻底的根本改革”（中性），也可指“激进改革”。",
    },
    sentences: [
      {
        source: "考研英语一 · 制度变革阅读考点",
        en: "Decarbonizing heavy industry will require a radical redesign of steel and cement kilns rather than minor tweaks.",
        zh: "重工业脱碳需要对钢铁和水泥窑炉进行根本性的重新设计，而不仅仅是小修小补。",
        focus: "radical = 根本的、彻底的",
      },
    ],
  },
  radiate: {
    tags: ["高频必考"],
    sentences: [
      {
        source: "考研英语一 · 城市生态阅读考点",
        en: "Dark asphalt avenues absorb intense sunlight by day and radiate trapped heat well into the night.",
        zh: "深色柏油大道在白天吸收强烈阳光，并在入夜很久后仍持续向外辐射积蓄的热量。",
        focus: "radiate heat = 散发、辐射热量",
      },
    ],
  },
  reflect: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. 反射（光线/倒影）；反映",
      exam: "v. (on) 深思，反思；(well/badly on) 给…带来好/坏影响",
      tip: "reflect on = 反思；reflect badly on = 有损……的声誉。",
    },
    sentences: [
      {
        source: "考研英语一 · 文化反思阅读考点",
        en: "Public monuments often reflect the political anxieties of the era that erected them more than the past they commemorate.",
        zh: "公共纪念碑往往更多地折射出建造它们那个时代的政治焦虑，而非其所纪念的过往历史。",
        focus: "reflect = 折射出、反映",
      },
    ],
  },
  register: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 登记，注册",
      exam: "v. 显露出（情绪）；注意到，留下印象；正式表达（抗议）",
      tip: "register a protest = 正式提出抗议；barely register = 几乎未被察觉。",
    },
    sentences: [
      {
        source: "考研英语一 · 舆论与心理阅读考点",
        en: "Warnings framed in abstract global averages seldom register emotionally with households worried about monthly bills.",
        zh: "用抽象的全球平均值表述的警告，很难在担忧每月账单的家庭心中产生情感触动。",
        focus: "register = 引起注意、留下深刻印象",
      },
    ],
  },
  render: {
    tags: ["高频必考", "翻译高频"],
    polysemy: {
      common: "v. 渲染（图像）",
      exam: "v. 使成为，致使；提供（服务/援助）；翻译",
      tip: "render + 宾语 + 形容词（如 render obsolete / powerless）是考研翻译与阅读超高频句型！",
    },
    sentences: [
      {
        source: "考研英语一 · 翻译与科技阅读考点",
        en: "Rapid software updates can render perfectly functional hardware obsolete years before it wears out.",
        zh: "快速的软件更新可能使性能完好的硬件在自然损耗之前数年就变得过时。",
        focus: "render + O + adj. = 使……变得……",
      },
    ],
  },
  reserve: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 预订（座位/房间）",
      exam: "v. 保留（权利/判断）/ n. 储备；自然保护区；矜持",
      tip: "reserve judgment = 保留意见、暂不作定论；without reserve = 毫无保留地。",
    },
    sentences: [
      {
        source: "考研英语一 · 科研评估阅读考点",
        en: "Independent reviewers chose to reserve judgment until the clinical trial published its full raw dataset.",
        zh: "独立评审人选择保留意见，直到该临床试验公布其完整的原始数据集。",
        focus: "reserve judgment = 保留判断、暂不表态",
      },
    ],
  },
  resolve: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. 解决（分歧/问题）",
      exam: "n. 决心，毅力 / v. 决定，下决心",
      tip: "test sb.'s resolve = 考验某人的决心；resolve to do = 决意做某事。",
    },
    sentences: [
      {
        source: "考研英语一 · 国际与政策阅读考点",
        en: "Prolonged inflation tested policymakers' resolve to keep interest rates restrictive despite slowing growth.",
        zh: "持续高企的通胀考验了政策制定者在增长放缓之际仍维持紧缩利率的决心。",
        focus: "resolve (n.) = 决心、定力",
      },
    ],
  },
  resort: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 度假胜地",
      exam: "v. (to) 求助于，诉诸（常指不得已手段）/ n. 权宜之计",
      tip: "resort to + n./doing = 不得已诉诸于……；as a last resort = 作为最后手段。",
    },
    sentences: [
      {
        source: "考研英语一 · 法律与经济阅读考点",
        en: "Cash-strapped municipalities increasingly resort to automated traffic fines to plug structural budget gaps.",
        zh: "资金吃紧的地方政府越来越多地诉诸自动化交通罚款来填补结构性预算缺口。",
        focus: "resort to = 诉诸、求助于（不得已手段）",
      },
    ],
  },
  review: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. 复习",
      exam: "v./n. 审查，评审；书评/影评",
      tip: "peer review = 同行评议；under review = 正在接受审查。",
    },
    sentences: [
      {
        source: "考研英语一 · 学术出版阅读考点",
        en: "Open peer review aims to make editorial judgments more accountable without discouraging candid critique.",
        zh: "公开同行评议旨在让编辑评审更具问责性，同时不抑制坦诚的学术批评。",
        focus: "peer review = 同行评议",
      },
    ],
  },
  sanction: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n./v. 制裁，处罚",
      exam: "v./n. 批准，认可，正式准许（反义同词！）",
      tip: "考研英语一著名“反义同词”陷阱：既可表“制裁”，又可表“官方批准认可”！务必看搭配与态度。",
    },
    sentences: [
      {
        source: "考研英语一 · 制度与法律阅读考点",
        en: "While the ethics board refused to sanction human germline editing, it approved tightly monitored lab research.",
        zh: "尽管伦理委员会拒绝批准人类生殖系基因编辑，但它核准了受严格监管的实验室研究。",
        focus: "sanction = 正式批准、许可（正向义）",
      },
    ],
  },
  scale: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 鳞片；天平",
      exam: "n. 规模；比例尺；等级 / v. 攀登；按比例扩展（scale up）",
      tip: "on a large scale = 大规模地；economies of scale = 规模经济；tip the scales = 打破平衡。",
    },
    sentences: [
      {
        source: "考研英语二 · 能源与产业阅读考点",
        en: "Pilot carbon-capture plants work well in laboratories, yet few have managed to scale affordably to industrial levels.",
        zh: "先导碳捕集装置在实验室中表现良好，但鲜有项目能以可负担的成本扩展到工业规模。",
        focus: "scale 作动词 = 规模化扩展",
      },
    ],
  },
  school: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 学校",
      exam: "n. 学派，流派；（鱼）群 / v. 训练，培养",
      tip: "a school of thought = 一种思想流派/学派，考研英语一学术阅读极高频！",
    },
    sentences: [
      {
        source: "考研英语一 · 经济学史阅读考点",
        en: "A rival school of economists contends that central banks underestimate how structural supply shocks drive prices.",
        zh: "另一学派的经济学家主张，各国央行低估了结构性供给冲击推高物价的程度。",
        focus: "school of economists = 经济学派",
      },
    ],
  },
  screen: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 屏幕",
      exam: "v. 筛查，甄别；遮蔽，保护；放映",
      tip: "screen applicants / patients = 筛选应聘者 / 筛查患者。",
    },
    sentences: [
      {
        source: "考研英语二 · 招聘与科技阅读考点",
        en: "Employers rely heavily on automated software to screen thousands of resumes before a human recruiter reads a single line.",
        zh: "雇主高度依赖自动化软件筛选数千份简历，之后人类招聘官才会读到其中哪怕一行字。",
        focus: "screen = 筛选、甄别",
      },
    ],
  },
  secure: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "adj. 安全的，稳固的",
      exam: "v. 设法获得，赢得；固定；担保",
      tip: "secure funding / a deal / consent = 争取到资金 / 达成协议 / 获得同意。",
    },
    sentences: [
      {
        source: "考研英语二 · 职场与创业阅读考点",
        en: "Small cultural venues often struggle to secure multi-year grants that allow long-term artistic planning.",
        zh: "小型文化场馆往往难以争取到支持长期艺术规划的多年期资助。",
        focus: "secure 作动词 = 设法获得、争取到",
      },
    ],
  },
  sentence: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 句子",
      exam: "n./v. 判决，宣判（刑罚）",
      tip: "be sentenced to = 被判处……徒刑。",
    },
    sentences: [
      {
        source: "考研英语一 · 司法改革阅读考点",
        en: "Legal scholars warned that opaque risk-scoring algorithms should never dictate the length of a criminal sentence.",
        zh: "法学学者警告称，不透明的风险评分算法绝不应主导刑事判决的刑期。",
        focus: "criminal sentence = 刑事量刑、判决",
      },
    ],
  },
  serve: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. 服务，端上（饭菜）",
      exam: "v. 起…作用，充当；符合，满足；服（刑/役）",
      tip: "serve as = 充当；serve to do = 起到……作用；serve one's purpose = 满足目的。",
    },
    sentences: [
      {
        source: "考研英语一 · 政策评论阅读考点",
        en: "Strict disclosure mandates serve to deter conflicts of interest before they distort clinical recommendations.",
        zh: "严格的信息披露规定有助于在利益冲突扭曲临床建议之前就加以遏制。",
        focus: "serve to do = 起到……作用",
      },
    ],
  },
  shape: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 形状",
      exam: "v. 塑造，决定…的发展 / n. 状况，状态",
      tip: "shape public perception = 塑造公众认知；in good/bad shape = 状况良好/糟糕。",
    },
    sentences: [
      {
        source: "考研英语一 · 城市与行为阅读考点",
        en: "Street architecture quietly shapes how frequently neighbors pause to converse and build mutual trust.",
        zh: "街道建筑在潜移默化中塑造着邻里停下交谈、建立互信的频率。",
        focus: "shape 作动词 = 塑造、深刻影响",
      },
    ],
  },
  sound: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 声音 / v. 听起来",
      exam: "adj. 合理的，稳健的，可靠的；酣畅的",
      tip: "economically/scientifically sound = 在经济/科学上站得住脚的、合理的。",
    },
    sentences: [
      {
        source: "考研英语一 · 政策评估阅读考点",
        en: "A proposal can be economically sound on paper yet politically unworkable without visible local benefits.",
        zh: "一项方案在纸面上或许合乎经济逻辑，但若缺乏可见的地方收益，在政治上仍难以推行。",
        focus: "sound (adj.) = 合理可靠的、稳健的",
      },
    ],
  },
  spell: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 拼写",
      exam: "v. 意味着，招致（后果）/ n. 一段时间；魔咒",
      tip: "spell trouble / disaster / the end of = 意味着麻烦/灾难/……的终结。",
    },
    sentences: [
      {
        source: "考研英语一 · 商业与媒体阅读考点",
        en: "Declining print advertising did not immediately spell the end of investigative journalism, but forced painful restructuring.",
        zh: "平面广告的下滑并未立刻宣告调查新闻的终结，却迫使行业经历了痛苦的重组。",
        focus: "spell the end of = 意味着……的终结",
      },
    ],
  },
  stake: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 木桩",
      exam: "n. 利害关系；股份；赌注 / v. 押注于",
      tip: "at stake = 处于危险中、攸关生死；have a stake in = 与……有利害关系；stakeholder = 利益相关方。",
    },
    sentences: [
      {
        source: "考研英语一 · 科技治理阅读考点",
        en: "With public confidence in elections at stake, platforms faced mounting demands to label synthetic political ads.",
        zh: "由于公众对选举的信任岌岌可危，各大平台面临越来越强烈的呼声，要求标注合成政治广告。",
        focus: "at stake = 处于危险境地、攸关存亡",
      },
    ],
  },
  stem: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 茎，干",
      exam: "v. (from) 起源于，源于；遏制，阻止（流动/趋势）",
      tip: "stem from = 源于……；stem the tide/decline = 遏制潮流/下滑趋势（一词两重动词义！）。",
    },
    sentences: [
      {
        source: "考研英语一 · 社会问题阅读考点",
        en: "Much of the burnout reported by young physicians stems from clerical software burdens rather than patient care.",
        zh: "年轻医生反映的职业倦怠很大程度上源于文书软件负担，而非照护患者本身。",
        focus: "stem from = 源于、由……引起",
      },
    ],
  },
  subject: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 学科，主题",
      exam: "n. 实验对象；国民 / adj. (to) 易受…影响的；取决于 / v. (to) 使遭受",
      tip: "考研英语一头号多义词！be subject to = 易受……影响/须服从于；test subject = 受试者。",
    },
    sentences: [
      {
        source: "考研英语一 · 监管与实验阅读考点",
        en: "Commercial drones are now subject to stricter airspace registration rules near congested metropolitan airports.",
        zh: "商用无人机如今在繁忙的大都市机场附近须遵守更严格的空域登记规定。",
        focus: "be subject to = 受……约束/支配",
      },
    ],
  },
  subscribe: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 订阅（报刊/会员）",
      exam: "v. (to) 赞同，同意（观点/理论）",
      tip: "subscribe to a view / theory = 赞同某种观点或理论。",
    },
    sentences: [
      {
        source: "考研英语一 · 思想观念阅读考点",
        en: "Few modern historians still subscribe to the myth that technological progress follows a single inevitable path.",
        zh: "如今很少有历史学家仍赞同“技术进步遵循单一必然路径”这一迷思。",
        focus: "subscribe to a myth/view = 赞同、信奉",
      },
    ],
  },
  suit: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 西装 / v. 适合",
      exam: "n. 诉讼，官司（lawsuit 简称）",
      tip: "file a suit / bring a suit against = 对……提起诉讼。",
    },
    sentences: [
      {
        source: "考研英语一 · 版权与诉讼阅读考点",
        en: "Several independent authors filed a collective suit alleging that their books were copied without compensation.",
        zh: "多位独立作者提起了集体诉讼，指控其作品在未经补偿的情况下被复制使用。",
        focus: "file a suit = 提起诉讼",
      },
    ],
  },
  tailor: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 裁缝",
      exam: "v. 量身定制，专门调整以适应",
      tip: "tailor A to B = 使 A 专门契合 B 的需求。",
    },
    sentences: [
      {
        source: "考研英语二 · 教育与消费阅读考点",
        en: "Community colleges increasingly tailor evening curricula to the practical skill gaps of local employers.",
        zh: "社区学院越来越多地根据当地雇主的实际技能缺口量身定制夜校课程。",
        focus: "tailor ... to = 为……量身定制",
      },
    ],
  },
  tax: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 税 / v. 征税",
      exam: "v. 使不堪重负，考验（精力/耐心/资源）",
      tip: "tax one's patience / resources = 极大消耗/考验耐心或资源。",
    },
    sentences: [
      {
        source: "考研英语一 · 社会基础设施考点",
        en: "Successive winter storms severely taxed emergency shelters and municipal power crews across the region.",
        zh: "接连来袭的冬季风暴让该地区的应急庇护所和市政电力抢修队不堪重负。",
        focus: "tax 作动词 = 使承受重压、过度消耗",
      },
    ],
  },
  term: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "n. 学期；术语",
      exam: "n. [pl.] 条款；关系 / v. 把…称为 / n. 任期",
      tip: "come to terms with = 接受现实、妥协；in terms of = 就……而言；on equal terms = 平等地。",
    },
    sentences: [
      {
        source: "考研英语一 · 科技与社会阅读考点",
        en: "Societies are still struggling to come to terms with how swiftly synthetic media can erode shared facts.",
        zh: "整个社会仍在艰难适应并直面这样一个现实：合成媒体能以多快的速度侵蚀共同事实。",
        focus: "come to terms with = 正视并接受（棘手现实）",
      },
    ],
  },
  treat: {
    tags: ["阅读高频", "熟词僻义"],
    polysemy: {
      common: "v. 对待；请客；治疗",
      exam: "v. 探讨，论述；把…视作 / n. 乐事，难得享受",
      tip: "treat A as B = 把 A 视作 B；treat of = 论述（书面语）。",
    },
    sentences: [
      {
        source: "考研英语一 · 制度评论阅读考点",
        en: "Public health agencies now treat loneliness as a measurable risk factor rather than a private emotional flaw.",
        zh: "公共卫生机构如今将孤独感视作一项可衡量的健康风险因素，而非单纯的个人情绪缺陷。",
        focus: "treat A as B = 把 A 看作 B",
      },
    ],
  },
  undermine: {
    tags: ["阅读高频", "写作高频"],
    sentences: [
      {
        source: "考研英语一 · 制度与伦理阅读考点",
        en: "Selective enforcement of workplace rules can quickly undermine employee morale and institutional credibility.",
        zh: "选择性地执行职场规章，会迅速暗中削弱员工士气和机构公信力。",
        focus: "undermine = 暗中削弱、破坏根基",
      },
    ],
  },
  vehicle: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 车辆，交通工具",
      exam: "n. 媒介，载体，手段（传播思想/投资）",
      tip: "a vehicle for change / expression / investment = 变革/表达/投资的载体与工具。",
    },
    sentences: [
      {
        source: "考研英语一 · 文化与经济阅读考点",
        en: "Public broadcasting was originally conceived as a civic vehicle for shared cultural literacy rather than ad sales.",
        zh: "公共广播最初被构想为提升全民共同文化素养的公共载体，而非广告销售工具。",
        focus: "vehicle for = ……的载体、媒介",
      },
    ],
  },
  warrant: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 搜查令，逮捕令",
      exam: "v. 使有必要，证明…正当合理",
      tip: "warrant closer scrutiny / attention = 值得/有必要进行更严密的审查或关注。",
    },
    sentences: [
      {
        source: "考研英语一 · 科学审查阅读考点",
        en: "The preliminary findings are intriguing enough to warrant a larger randomized study across multiple hospitals.",
        zh: "初步研究结果足够引人注目，有必要在多家医院开展更大规模的随机对照研究。",
        focus: "warrant = 证明有必要、值得",
      },
    ],
  },
  weather: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "n. 天气",
      exam: "v. 经受住，安全度过（风暴/危机）；风化",
      tip: "weather the storm / crisis / downturn = 经受住风暴/熬过经济低谷。",
    },
    sentences: [
      {
        source: "考研英语二 · 商业韧性阅读考点",
        en: "Firms with diversified supply chains were far better positioned to weather sudden shipping disruptions.",
        zh: "供应链多元化的企业显然更有能力安然度过突如其来的航运中断。",
        focus: "weather 作动词 = 经受住、安然度过",
      },
    ],
  },
  yield: {
    tags: ["高频必考", "熟词僻义"],
    polysemy: {
      common: "v. 屈服，让步",
      exam: "v. 产生（收益/结果/数据）/ n. 产量，收益率",
      tip: "yield insights / results / high returns = 产出洞见/结果/高回报；yield to = 向……屈服。",
    },
    sentences: [
      {
        source: "考研英语一 · 科研与经济阅读考点",
        en: "Long-term ecological monitoring rarely yields instant headlines, yet it provides the baseline essential for climate policy.",
        zh: "长期生态监测很少能立刻产出轰动新闻，却为气候政策提供了不可或缺的基线数据。",
        focus: "yield = 产出、带来（结果/回报）",
      },
    ],
  },
};

const NOTE_POLYSEMY_RE = /熟词僻义|一词多义|僻义/;

/** Extract an automatic polysemy marker when a catalog entry's note already highlights 熟词僻义/一词多义. */
export function extractNotePolysemy(note?: string, senses?: readonly { pos: string; zh: string }[]): PolysemyMark | null {
  const raw = String(note ?? "").trim();
  if (!raw || !NOTE_POLYSEMY_RE.test(raw)) return null;
  const cleaned = raw
    .replace(/^[^：:]*?(?:熟词僻义|一词多义|僻义)[^：:]*?[：:]\s*/, "")
    .trim();
  const common = senses?.[0] ? `${senses[0].pos} ${senses[0].zh}`.trim() : "常规义";
  const examSense = senses && senses.length > 1 ? `${senses[1].pos} ${senses[1].zh}`.trim() : "";
  return {
    common,
    exam: examSense || cleaned.slice(0, 44),
    tip: cleaned || raw,
  };
}

/** Resolve curated Kaoyan exam sentences and polysemy intel (falling back to entry.note polysemy detection). */
export function getKaoyanIntel(
  word: string,
  entry?: Pick<Entry, "note" | "senses" | "section">,
): ResolvedKaoyanIntel | null {
  const key = normalize(word);
  const curated = KAOYAN_EXAM_INTEL[key];
  const notePoly = curated?.polysemy ? null : extractNotePolysemy(entry?.note, entry?.senses);
  if (!curated && !notePoly) return null;
  const polysemy = curated?.polysemy ?? notePoly ?? null;
  const tags = [...(curated?.tags ?? [])];
  if (polysemy && !tags.includes("熟词僻义")) tags.push("熟词僻义");
  return {
    sentences: curated?.sentences ?? [],
    polysemy,
    tags,
    ...(notePoly ? { polysemyFromNote: true } : {}),
  };
}

/** True when a word is flagged as 熟词僻义 via either the curated Kaoyan intel table or its catalog exam note. */
export function isPolysemyWord(word: string, entry?: Pick<Entry, "note" | "senses">): boolean {
  const key = normalize(word);
  if (KAOYAN_EXAM_INTEL[key]?.polysemy) return true;
  if (entry?.note && NOTE_POLYSEMY_RE.test(entry.note)) return true;
  return false;
}

export const CURATED_KAOYAN_WORDS = Object.keys(KAOYAN_EXAM_INTEL);
