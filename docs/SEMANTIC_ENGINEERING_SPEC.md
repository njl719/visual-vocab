# Visual Vocab · 语义工程规范（Semantic Engineering Specification v2.2）

- **文档版本**：`v2.2`
- **生效日期**：`2026-12-02`（`v2.2` 正式确立 **多风格视觉策略**、**三评委盲审与批注驱动多风格生图协议 `jury-5-to-critique-gen`** 及 **既有高质插画保护法则「先检查、好图保留」**；兼容 `v2.1` 五选一 `best-of-5` 与 Wave 2/3 历史验收资产）
- **适用范围**：Visual Vocab（词光）全部词库与多模态资产流水线，覆盖开放 **Word Atlas**（7,298 词，CC BY 4.0）、**2027 考研红宝书 100 词样板**（`redbook-2027-sample-100`）及 **2027 考研红宝书 6,529 词完整词库**。
- **权威地位**：本文档为本仓库语义保真、视觉准入、音频绑定、权利隔离与自动化门禁的**唯一权威工程规范**。历史阶段记录保存在 `docs/handoffs/01-95*`，仅作归档审计依据，严禁覆盖或篡改。
- **可执行门禁**：`npm.cmd run check:semantic-spec`（实现：`scripts/check_semantic_engineering_spec.mjs`；单元测试：`src/atlas/semanticSpec.test.ts`）。

---

## 1. 语义保真第一性原理公理（First-Principles Axioms）

Visual Vocab 的任何数据构建、资源晋级、前端渲染与版本发布，均须无条件满足以下六条不可违背的工程公理：

| 编号 | 公理名称 | 形式化不变量（Invariant） | 典型违例与历史教训 | 强校验入口 |
| --- | --- | --- | --- | --- |
| **A1** | **结构 ≠ 语义** (`Structure != Semantics`) | $\text{ValidSchema}(x) \land \text{HTTP200}(x) \land \text{UniqueSHA}(x) \not\Rightarrow \text{SemanticallyApproved}(x)$ | 早期 6,529 张程序化火柴人 SVG 与 4,025 张未审词头匹配虽满足结构检查与唯一哈希，但不具备考纲记忆效度，禁止绕过语义准入直接进入默认学习路径。 | 账本 `matchTier` 分层 + 视觉联系表 QA |
| **A2** | **文件名 ≠ 义项** (`Filename != Sense`) | $\text{norm}(w_{\text{rb}}) = \text{slug}(a) \not\Rightarrow \text{Sense}(w_{\text{rb}}) \equiv \text{Sense}(a)$ | `china`（红宝书：瓷器 vs Word Atlas：中国）、`gram`（词根 vs 克）、`sake`（日本清酒 vs 缘故）、`several`（各自的 vs 数个）及反义词缀对（`unemployment`↔`employment`、`dishonor`↔`honor`）严禁按词头字符串直连。 | 假朋友注册表 + 反义词缀禁令 + 主义项 bigram 校验 |
| **A3** | **主义项支配原则** (`Primary-Sense Dominance`) | $\text{PromoteAuto}(w, a) \Rightarrow \text{Overlap}(\text{Gloss}_{\text{rb}}(w),\ \text{Sense}_1(a)) \neq \varnothing$ | 画面锚点必须优先对齐考研红宝书的核心主义项。仅命中 Word Atlas 次义项（`Tier 3`）或与主义项零重合（`Tier 4`）的配图禁止自动晋级，必须经联系表逐图目视裁决。 | `Tier 1/2` 主义项双字重合门禁 + Stage C 联系表 QA |
| **A4** | **盲测零泄露不变量** (`Zero-Leak Blind Quiz`) | $\forall q \in \{\text{picture}, \text{recall}, \text{spell}\}:\ \text{VisibleText}(q.\text{visual}) \cap \text{Letters}(w) = \varnothing$ | 看图补句（`picture`）、看图回忆（`recall`）与拼写（`spell`）必须同时满足：① `<Illustration concealWord />` 隐藏占位书票上的英文词头；② 插画像素内零英文词头、零字母标签、零水印。 | `Learn.tsx` 静态门禁 + 联系表视觉审查 |
| **A5** | **音文原子绑定** (`Audio-Text Atomic Binding`) | $\text{audioEx}(w) \neq \text{null} \Rightarrow \text{normText}(w.\text{ex}_k.\text{en}) = \text{normText}(\text{Source}(w.\text{audioEx}_k).\text{en})$ | 曾出现 88 个样板词展示红宝书例句、却继承了 Word Atlas `audioEx` MP3 导致“看 A 句播 B 句”的严重缺陷。凡无同文录音的例句必须显式置 `null` 并交由 Web Speech 兜底。 | 全量 6,529 词 `audioEx` / `audioEx2` 文本全等校验 |
| **A6** | **溯源与授权隔离** (`Provenance & License Isolation`) | $\forall a \in \text{Catalog}:\ \text{Known}(a.\text{source}, a.\text{license}) \land \text{Domain}(a) \subseteq \text{AllowedBoundary}(a.\text{license})$ | 开放 Word Atlas（CC BY 4.0）、100 词公开样板包（`vocab-media.zip`）、本机私有 `.local/`（无再分发授权）与受保护 AppDeploy 线上运行时严格隔离，严禁跨界写入或进入 Git。 | `.gitignore` + `git ls-files` + 生产/DEV URL 边界校验 |

---

## 2. 视觉语义分层与硬排除分类学（Visual-Semantic Taxonomy）

### 2.1 准入分层定义（Tier 0 – Tier 4）

所有 6,529 条红宝书词条在语义视觉账本（`.local/image-audit/semantic-promo-20261201/approved-matches.json`）中**必须且仅能**落入唯一分类，满足分区完备性：`approved.length + excluded.length === 6529` 且 ID 全局唯一、互斥。

| 层级 | 语义定义 | 典型 `matchTier` 标识 | 自动上线 | 必需证据与复核门槛 |
| --- | --- | --- | --- | --- |
| **Tier 0** | **人工 / 联系表视觉 QA 终审层** | `manual_approved_github_v10`、`sample_visual_qa_pass`、`sample_custom_gouache_qa_pass`、`sample_generated_visual_qa_pass`、`generated_visual_qa_pass`、`generated_unmatched_qa_pass`、`generated_replaces_hold_qa_pass`、`generated_bespoke_gouache_qa_pass`、`tier0_contact_sheet_rescue`、`audit_b_*_qa_pass`、`audit_c_*_qa_pass` | 允许（已终审） | 经过逐图目视或联系表（Contact Sheet）语义核验并落盘 `verdict` / `releaseGate` / `consensus` 证据；允许在视觉确认明确表意的前提下覆盖功能词或替换 `hold`（替换 `hold` 时仅限非 Word Atlas 原创画作）。 |
| **Tier 1** | **主义项 + 词性双一致自动准入层** | `tier1_primary_sense_pos_exact` | 允许 | ① 词头规范化精确一致；② 未触发任何硬排除规则（非 `hold`、非假朋友、非反义词缀、非纯功能词）；③ 红宝书中文释义与 Word Atlas **第一义项**共享 $\ge 1$ 个中文双字词（CJK bigram）；④ 规范化词性集合（`n`/`v`/`adj`/`adv` 等）存在非空交集。 |
| **Tier 2** | **受控跨词性 / 拼写 / 屈折准入层** | `tier2_primary_sense_cross_pos`、`tier2_spelling_variant`、`tier2_morphological_inflection` | 受控允许 | 全部硬排除规则恒生效。跨词性类须词头精确匹配且命中 Word Atlas 第一义项 CJK bigram；英美拼写变体（如 `color/colour`、`center/centre`、`skeptical/sceptical`、`e-mail/email`）与安全屈折形态须经过白名单或联系表复核确认无义项漂移。 |
| **Tier 3** | **仅次义项重合待审层** | 排除理由：`tier3_secondary_sense_only` | **禁止自动上线** | 仅与 Word Atlas 第 2+ 义项存在中文双字重合，与第一义项无重合。默认拦截进入 `excluded[]`，必须经 Stage C 联系表视觉审计确认画作实际描绘的正是红宝书主义项后，方可升格为 Tier 0 签发。 |
| **Tier 4** | **弱重合 / 零重合 / 未匹配待补层** | 排除理由：`tier4_weak_or_no_primary_overlap`、`unmatched_no_artwork_yet`、`pure_function_word_pos`、`manual_hold_v10`、`explicit_false_friend` | **禁止自动上线** | 进入 Stage C 联系表审查或 Stage D 定制生图队列。在正式配图就绪前，前端统一渲染确定性 12 颜料 × 6 纹样编辑部书票（Editorial Bookplate，盲测步自动隐藏词头）。 |

### 2.2 六大硬排除规则（Hard Exclusion Rules）

以下六条红线在**任何批量脚本与自动化门禁中具有最高优先级**，优先级高于词头匹配与统计覆盖率目标：

1. **`manual_hold` 不可变律（Immutable Hold Protection）**
   - 覆盖度基线 `github-image-coverage-6529-v10.json` 中已标为 `semantic_review_status === "hold"` 的 97 个词条，**永久禁止**由任何自动规则重新激活其 Word Atlas 原图（`source === "designfuchen/word-atlas"` 或指向 `designfuchen/word-atlas` 的 `imageUrl` 恒判 FAIL）。
   - 解除无图状态的**唯一合法路径**：提供经过独立视觉验收的**全新原创/定制画作**（`license: "project-original"`），以 `generated_replaces_hold_qa_pass` 等 Tier 0 标识入账。

2. **反义词缀禁令（Antonym-Prefix & Negation-Suffix Ban）**
   - 严禁在仅相差反义前缀或否定后缀的词对之间建立视觉或音频映射。
   - **禁止前缀集合**：`un-`, `in-`, `im-`, `il-`, `ir-`, `dis-`, `non-`, `anti-`, `mis-`, `de-`, `counter-`。
   - **禁止后缀集合**：`-less`（含 `X` ↔ `Xless`、`X-y` ↔ `Xiless` 及 `Xful` ↔ `Xless` 对偶，如 `useful` ↔ `useless`、`careful` ↔ `careless`）。
   - **本库实测高危陷阱样本（共 77 组）**：`unemployment`↔`employment`、`unload`↔`load`、`impatient`↔`patient`、`childless`↔`child`、`disbelief`↔`belief`、`discontinue`↔`continue`、`dishonor`↔`honor`、`disinfect`↔`infect`、`impair`↔`pair`、`intuition`↔`tuition`、`discard`↔`card`。

3. **假朋友注册表（Explicit False-Friend Registry）**
   - 对已知红宝书考纲主义项与 Word Atlas 主画作严重背离的词头建立显式黑名单，禁止从 `designfuchen/word-atlas` 晋级：
     - **全量词库注册项**：`china`（红宝书侧重“瓷器” vs Atlas 绘“中国”）、`gram`（词根 `-gram` vs 重量“克”）、`sake`（“日本清酒” vs `for the sake of` 缘故）、`several`（“各自的/分别的” vs “数个”）。
     - **100 词样板联系表驳回项（已全部以定制暖水粉图替换）**：`adopt`、`advance`、`alter`、`approach`、`certain`、`context`、`impact`。

4. **纯语法功能词策略（Pure Function-Word Policy）**
   - 词性匹配 `/^(prep|conj|pron|det|art|aux|int|modal)\.?$/i` 的纯语法虚词（如介词、连词、代词、冠词、助动词、感叹词、情态动词），**禁止**落入 Tier 1 / Tier 2 自动晋级层。
   - 仅当经由 Stage C 联系表目视确认画面传递了清晰的空间/逻辑/关系图示，或由定制图解画作替换时，方可以 Tier 0 签发。

5. **画面零内嵌文字、零水印、零低工艺图标混入（Zero Text / Watermark / Low-Craft Pollution）**
   - 任何进入样板包或全量词库的正式插画，画面内**严禁**出现目标英文词头、散落英文字母、标牌文字、艺术家签名、数字公式文本或第三方版权水印。
   - 严禁将低工艺程序化火柴人 SVG、Mulberry 符号或 Twemoji 图标混入正式视觉画库，避免记忆画面降格。

6. **多风格视觉策略与统一质量合约（Multi-Style Visual Policy & Universal Quality Contract，v2.2）**
   - **六大合法视觉风格分类（Approved Multi-Style Taxonomy）**：在保留暖水粉基线的基础上，自 `v2.2` 起按词义记忆冲击力择优采用以下六类经核验的视觉风格（账本与 `custom-approved.json` 同时接受规范 slug 与紧凑徽章别名）：

     | 规范 `styleTag` | 紧凑徽章别名 | 适用词义与场景定位 | 来源与授权约束 |
     | --- | --- | --- | --- |
     | `searched-photo` | `SEARCH PHOTO` | 真实世界强视觉冲击场景（高速动车、竞技对抗、自然地貌、微观实拍） | Openverse / Wikimedia Commons 无水印开放图（仅限 `CC0/PD`、`CC BY`、`CC BY-SA`，必须锁定 `creator` 与 `sourceUrl`） |
     | `searched-art` | `SEARCH ART` | 经典馆藏雕塑、浪漫派油画与建筑艺术杰作（如罗丹雕塑、风暴悬崖古堡） | 同上，须经三评委盲审确认无签名/展签文字泄露 |
     | `generated-photo` | `GEN PHOTO` | 国家地理/编辑部级实拍隐喻（航拍之字山路、枯木新芽、湿润海绵） | `project-original`，由三评委批注驱动或五选一筛选生成 |
     | `generated-anime` | `GEN ANIME` | 强烈情绪、人物戏剧冲突与抽象心理动作（新海诚/吉卜力/京阿尼电影级关键帧） | `project-original`，严禁漫画对话框与拟声词文字 |
     | `generated-cinematic` | `GEN CINEMATIC` | 高度抽象学术/哲学/机制概念（电影海报级概念隐喻与光影叙事） | `project-original`，单一强记忆焦点，拒绝拼贴 |
     | `warm-gouache` | `WARM GOUACHE` | Word Atlas 基线、100 词样板与温暖绘本叙事词条 | `CC BY 4.0`（Word Atlas）或 `project-original`（定制水粉） |

   - **跨风格统一质量不变量（Universal Quality Invariants）**：无论属于上述 6 种风格中的哪一种，均必须无条件满足：
     1. **画布与格式**：统一 `512×512`（1:1 正方形）WebP（`quality=84..85, method=6`），严禁遗留 `.svg` 进入 100 词正式样板包 `vocab-media.zip`；开放 Word Atlas 同步配 `256×256` 缩略图。
     2. **体积预算**：单图硬门禁 `1 KB .. 150 KB`（`1,024 .. 153,600 bytes`）；非正方形历史生成图须经 `scripts/normalize_visual_approved.py` 无裁切缩放归一化。
     3. **一秒直达主义项与 200px 清晰剪影**：在 `200px` 缩略图尺寸下仍保持高辨识度主体轮廓，1 秒内直观唤起红宝书第一中文主义项，零文字/零水印/零签名。

### 2.3 语义视觉账本最小 Schema 契约

`.local/image-audit/semantic-promo-20261201/approved-matches.json` 须遵循如下结构不变量（支持 `tier1/2` 开放匹配、`best-of-5` 开放/本地五选一与 `jury-5-to-critique-gen` 三评委批注驱动生图）：

```json
{
  "schemaVersion": 1,
  "policy": {
    "description": "...",
    "sourceAttribution": {
      "wordAtlas": { "repository": "designfuchen/word-atlas", "commit": "<40-hex-sha>", "license": "CC BY 4.0" },
      "generatedReplacements": { "releaseGate": "...", "license": "project-original" }
    }
  },
  "summary": {
    "totalCatalogWords": 6529,
    "approvedTotal": 6529,
    "excludedTotal": 0
  },
  "approved": [
    {
      "id": "rb27-generalize-275",
      "bookOrder": 275,
      "word": "generalize",
      "section": "必考词",
      "matchTier": "tier0_jury_critique_gen_qa_pass",
      "source": "project-showcase24-jury-gen",
      "license": "project-original",
      "localPath": ".local/image-audit/completion-queue-20261201/generated/rb27-generalize-275.webp",
      "selectionMode": "jury-5-to-critique-gen",
      "searchedCandidateCount": 5,
      "styleTag": "GEN CINEMATIC",
      "juryVotes": { "semantic": "GENERATE(1)", "impact": "GENERATE(1)", "craft": "GENERATE(2)" },
      "selectionRationale": "All 5 open search candidates were off-topic; unanimous 3/3 jury directed bespoke prism-unification concept."
    }
  ],
  "excluded": [
    {
      "id": "rb27-example-excluded",
      "bookOrder": 501,
      "word": "...",
      "section": "必考词",
      "reason": "unmatched_no_artwork_yet",
      "note": "..."
    }
  ]
}
```

---

## 3. 6,529 词批量补齐与可断点续跑生产协议（4-Stage Completion Protocol）

为在**零语义妥协**的前提下将完整 6,529 词逐步推向 100% 工作室级暖水粉配图覆盖，所有视觉扩充工作统一遵循标准四阶段闭环流水线：

```text
Stage A (开放词形/拼写精确抢救)
   └─▶ Stage B (本地已验收生成资产归一化)
          └─▶ Stage C (联系表人工/VLM 视觉终审)
                 └─▶ Stage D (可断点续跑定制生图 + 6×3/6×4 联系表门禁 + 账本锁定)
```

### Stage A — 开放许可词形与拼写精确抢救

- **资产池**：`public/atlas/img/*.webp`（7,298 张 CC BY 4.0 512×512 暖水粉图）。
- **允许规则**：
  1. 词头精确匹配（Tier 1 主义项+词性双一致 / Tier 2 跨词性主义项一致）。
  2. 英美拼写变体（`-our/-or`, `-re/-er`, `-ise/-ize`, `-ll/-l`）及连字符/空格变体（如 `e-mail`→`email`、`co-operate`→`cooperate`）。
  3. 安全词形屈折/同根词（如复数/单数、规则过去分词/形容词），须**强制通过反义词缀禁令与假朋友检查**，且与红宝书主义项高度一致或经 Stage C 联系表视觉确认。
- **输出**：写入账本 `approved[]` 并锁定 `source: "designfuchen/word-atlas"`、`license: "CC BY 4.0"` 及 `atlasSlug`。

### Stage B — 本地已验收生成资产标准化入账

- **资产池**：全量清查 `.local/image-audit/` 与 `.local/visual-expansion/consensus-ledger.json` 中已通过历史视觉评审的高工艺画作（如 `FINAL_RELEASE_GATE_V44` PASS 池与双共识替换池）。
- **质量筛除**：明确剔除火柴人程序化 SVG、Mulberry 符号与 Twemoji 图标，维持全站暖水粉风格一致。
- **格式归一化**：统一调用 `scripts/normalize_visual_approved.py`，将非正方形/大体积原图以四角纸色采样无裁切缩放为 `512×512` q84 WebP（单图 $\le 150\text{ KB}$），落盘 `.local/image-audit/semantic-promo-20261201/normalized/<id>.webp`，通过 Vite DEV 路由 `/local/visual-approved/<id>.webp` 隔离加载（生产 `imageUrl` 保持隔离直至独立发布授权就绪）。

### Stage C — 联系表人工 / 多模态视觉审计（Tier 3/4、功能词与形态候选）

- **适用对象**：`tier3_secondary_sense_only`、`tier4_weak_or_no_primary_overlap`、`pure_function_word_pos`、Stage A 形态/派生候选以及人工抽检批次。
- **标准作业**：
  1. 每页按 **50–64 图**（或高精审核 **18–24 图**）渲染带序号、`bookOrder`、英文词头、词性与红宝书中文主义项标签的联系表 PNG。
  2. 审校者（人工或只读 VLM 质检员）逐图比对画作内容与红宝书主义项，签发 `PASS` 或 `HOLD` 并附一句话视觉依据（`note`）。
  3. 逐词裁决持久化为 `.local/image-audit/completion-queue-*/visual-qa-verdicts.json`，确保 100% 词条有记录、零遗漏、零重复。
  4. 仅 `PASS` 项经账本重建进入正式学习目录；`HOLD` 项保持拦截并转入 Stage D 定制生图队列。

### Stage D — 可断点续跑定制生图与联系表门禁

- **优先级队列**：按考纲价值严格排序——**`必考词`（按 `bookOrder` 升序，确保高频前 500 词率先逼近 100%）→ `基础词` → `超纲词`**。
- **断点续跑状态机**：队列清单 `.local/image-audit/completion-queue-*/queue.json` 以稳定词条 `id`（`rb27-<slug>-<order>`）为主键，维护状态流转：
  - `queued` → `generated` → `qa_pass`（或 `qa_reject` 退回改写 Prompt 重生）→ `normalized_512` → `integrated`。
  - 每次运行仅消费 `queued` / `qa_reject` 批次（默认 **20–24 词/批**），绝不覆盖已 `qa_pass` / `integrated` 的稳定资产。
- **风格基因 Prompt 编译器**：
  - 固定前置暖水粉编辑部绘本画风 DNA（warm cream paper texture, hand-painted gouache editorial illustration, muted mineral pigments, soft daylight, single focal scene, centered square 1:1 composition）。
  - 依词性构造差异化场景隐喻：具体名词→标志性实物与自然环境；动作动词→明确主体与瞬间因果动态；形容词→具象感官/状态反差；抽象词→可直观读懂的人物互动或物理隐喻。
  - 强制否定后缀：`strictly no text, no English words, no letters, no numbers, no labels, no speech bubbles, no watermark, no split collage`。
- **五选一候选筛选协议（Best-of-5 Selection Protocol，v2.1 强制标准）**：
  - **多候选生成**：自 `v2.1` 起，Stage D 每个新生成词条必须以 `--candidates 5` 产出 **$N = 5$ 张独立确定性随机种子候选图**（`c1.webp`–`c5.webp`，`1024×1024 FP16 → 512×512 q84 WebP`），按 `.local/image-audit/completion-queue-20261201/candidates/<batch>/<id>/c{1..5}.webp` 逐文件断点续跑保存，确保构图视角与光影构型具备充分多样性。
  - **5 列行式横向盲比联系表（Row Selection Contact Sheet）**：每页排布 **5 词 × 5 列**（列标 `[1]` `[2]` `[3]` `[4]` `[5]`，每批 20 词产出 4 页联系表），单格 $\ge 256\text{px}$，每行顶部清晰标注 `bookOrder`、英文词头、词性、红宝书中文主义项与 `visualMetaphorZh`，供审校者或只读视觉评审员同屏横向比选。
  - **四维评估轴（4 Explicit Evaluation Axes）**：所有候选图均须围绕以下四个明确维度综合打分并择优：
    1. **主义项精准度（Primary-Sense Accuracy）**：画面能否脱离文字直接、唯一地传达红宝书考纲第一主义项（无次义漂移、无假朋友误导）；
    2. **零文字与零伪影洁净度（Zero-Text / Artifact Cleanliness）**：画面内严格零英文字母、单词标签、乱码符号、水印或拼贴割裂；
    3. **构图与解剖工艺（Composition & Anatomy Craft）**：主体居中聚焦、透视稳定、人物手脚/面部与器物物理结构无畸变崩坏；
    4. **暖水粉画风连贯度（Warm-Gouache Palette Cohesion）**：温暖纸纹底色、低饱和矿物水粉颜料、自然柔和日照，与全站 Word Atlas 及样板暖水粉视觉基因统一。
  - **唯一胜出与强制 `REGEN` 驳回律**：每个词条仅允许晋级 **1 张胜出候选**（`selectedCandidate ∈ {1, 2, 3, 4, 5}`）归一化写入 `.local/image-audit/semantic-promo-20261201/normalized/<id>.webp`；若 5 张候选均存在语义偏差、文字泄露或构图硬伤，**必须签发 `REGEN`**（写明缺陷原因并修订 Prompt/种子重跑，严禁在 5 张不合格候选中勉强凑数晋级）。
  - **溯源持久化契约（Provenance Schema）**：通过 `scripts/ingest_completion_art.py` 写入 `custom-approved.json` 与语义账本时，每条 Best-of-5 晋级记录**必须**持久化以下溯源字段（Wave 2/3 早期已完成验收的历史定制画作保持向后兼容，不受追溯性破坏）：
    - `selectionMode`: `"best-of-5"`
    - `candidateCount`: 整数且 $\ge 5$
    - `selectedCandidate`: 整数且 $1 \le \text{selectedCandidate} \le \text{candidateCount}$（严禁出现 `"REGEN"`、`0` 或越界索引）
    - `selectionRationale`: 非空评语字符串（说明胜出画面的关键语义锚点与淘汰其余候选的依据，零 `\uFFFD` 乱码）
    - `candidatePaths`（可选）：长度 $\ge 5$ 且去重无重复的候选路径清单
- **三评委盲审与批注驱动多风格生图协议（3-Judge Blind Jury & Critique-Driven Generation，`jury-5-to-critique-gen`，v2.2 推广标准）**：
  - **Step 1 — 开放无水印五候选初筛（Search-5 First）**：通过 `scripts/search_word_candidates.py`（并发可断点续跑）优先从 **Openverse** 与 **Wikimedia Commons** 检索并下载 **5 张无水印开放授权候选图**（仅允许 `CC0/PD`、`CC BY`、`CC BY-SA`，严格排除 `NC`/`ND`/`GPL` 与带水印图库），每张锁定 `license`、`creator`、`sourceUrl` 并统一裁剪归一化为 `512×512` WebP，排布为 `4×5` 或 `5×5` 盲审联系表。
  - **Step 2 — 三位独立盲审评委打分（3-Judge Blind Jury）**：三位相互隔离、互不偷看选票的评审角色各自独立审阅联系表并输出结构化选票 JSON（汇总脚本：`scripts/tally_showcase_jury.py`）：
    1. `jury-semantic`（语义准确首席评委）：审查 1 秒红宝书主义项精确命中与零文字泄露；若 5 张均偏题/含字则签发 **`hardVeto: true`** 并投票 `GENERATE`。
    2. `jury-impact`（记忆冲击力评委）：淘汰平庸无记忆点的摆拍/通用素材，择优推荐最具记忆张力的实拍、经典艺术或动漫/电影分镜。
    3. `jury-craft`（构图与工艺评委）：核验 200px 缩略图剪影清晰度、无水印/签名/噪点、无畸变与美学质感。
  - **Step 3 — 严格准入门槛与批注驱动定向生图**：
    - **搜索图胜出准入**：仅当某张候选同时满足 **$\ge 2/3$ 评委共识** + **零 `hardVeto`** + **支持评委均分 `avgScore >= 7.5`** 时直接晋级（记 `selectionMode: "best-of-5"`、`styleTag: "SEARCH PHOTO" | "SEARCH ART"`，并完整保留 `creator`、`sourceUrl`、`license`、`juryVotes`）。
    - **批注驱动定制生图（`jury-5-to-critique-gen`）**：凡未达上述门槛或触发 `hardVeto` 的词条，汇总三位评委的淘汰批注与推荐风格，生成零文字定制画面简报（`generation-briefs.json`），定向产出高冲击力多风格作品（`GEN PHOTO` / `GEN ANIME` / `GEN CINEMATIC` / `WARM GOUACHE`），复核通过后按 `selectionMode: "jury-5-to-critique-gen"` 入账，**必须持久化**：`searchedCandidateCount >= 5`、`styleTag`（合法多风格标签）、`juryVotes`（含 `semantic`/`impact`/`craft` 三键选票）与非空 `selectionRationale`。
- **既有高质插画保护法则（Existing-Artwork Preservation Rule ·「先检查、好图保留」）**：
  - **默认保留原则（Default `KEEP`）**：对全库已通过语义准入的历史插画（如既有 Word Atlas 暖水粉与已审定制图），**默认全部保留不动（`KEEP`）**，严禁无差别推翻重绘。
  - **先审后换门禁（Audit-Before-Replace）**：仅当经过两段式非破坏性审计——① 程序化体检（`512×512` 尺寸/文件大小异常/极低对比度空白检测、跨词 `dHash` 近似重复碰撞检测、高风险语义分层筛查）+ ② 人工/多模态联系表逐图复核——明确标定为 **`UPGRADE_RECOMMENDED`**（确凿存在义项偏移、画面平庸模糊、跨词撞图或文字泄露缺陷）后，方可进入 Search-5 → 三评委盲审 → 多风格替换队列。
- **终审联系表与全绿闭环**：
  - 批次胜出图入库后仍须渲染单图总览联系表二次复核零文字与构图品质，经 `scripts/ingest_completion_art.py` 转为 `512×512` q84/85 WebP 并写入 `custom-approved.json`（含来源、授权与评审溯源），随后重跑 `build_semantic_visual_ledger.mjs` → `build_redbook_full_catalog.mjs` → `npm.cmd run check:semantic-spec -- --strict-local` 全绿闭环。
- **标准工具链与当前实绩（2026-12-06 Wave 15 旗舰内容精修与全量 100.0% 验收达标）**：
  - **全量 `6,529 / 6,529`（100.0%）配图、`47/47` 存量弱图精修与最后 `4/4` 旧图清零**：语义视觉账本达成 **`6,529 / 6,529`（100.0%，`excludedTotal = 0`）**，三大分册全满——**`必考词` `1,853 / 1,853`（100.0%）**、**`基础词` `3,669 / 3,669`（100.0%）**、**`超纲词` `1,007 / 1,007`（100.0%）**；全库 **`6,529`** 张生效插画 SHA-256 全部唯一（`0` 缺图、`0` 重复碰撞组）。生效画作构成：**`100`** 张公开样板包 WebP（`59` Word Atlas + `41` custom gouache，`0` 遗留 SVG，`200` MP3）+ **`4,423`** 张已审开放 CC BY 4.0 Word Atlas 图 + **`2,006`** 张本机归一化 `512×512` WebP（均 $\le 150\text{ KB}$，全数通过四维原生 512px 视觉 QA 与 G8 溯源：`240` `best-of-5`、**`1,744`** `jury-5-to-critique-gen`）；Wave 14 完成 **`47 / 47`** 存量弱图升级，Wave 15 清零最后 **`4 / 4`** 张遗留 `firefly-v44` 必考旧图（`legislation`、`means`、`underlie`、`despite` -> `firefly-v44 = 0`）；`97 / 97` 条 v10 `manual_hold` 严格受保护（`G7 PASS`）。
  - **旗舰学习内容深度、词库洁净与音频全量闭环**：全量目录完成逐义项词性精准拆分与 `60` 条「义：」释义串行清洗，彻底清洗 100 词样板过期调试 `hint`、`➫` 与中英文乱空格并补齐多义项/双例句，达成全库 **`13,058`** 条双语例句（`6,529 / 6,529 = 100.0%` 均具日常+考试双例句且 `src/lib/text.ts` 高亮/挖空 **`0` 漏配**）、`0` 条 HTML 实体词头泄露、`0` 条 `"待核"` 词性标签、`0` 缺失 UK/US 音标与零 IPA HTML 泄露；**`1,853 / 1,853` 必考词**实现高频搭配 `col`、助记 `memoryCue` 与考点提醒 `note` **100.0%** 覆盖（`fam` `1,770/1,853`、`syn` `1,847/1,853`、`ant` `1,601/1,853`）；`src/lib/confusables.ts` 扩充至 **280 组（560 词）**全库核验无冲突易混词对；DEV UK/US 发音覆盖达 **`6,529 / 6,529`（100.00%，`4,879` 公开 Word Atlas 实录 + `1,650` 本地回退）**，`4,779` 条 `audioEx` 与 `868` 条 `audioEx2` 全量通过文本原子全等校验。
  - **自动化门禁全绿**：`npm.cmd test` **86/86 PASS**、`npm.cmd run check:semantic-spec -- --strict-local` **8/8 PASS（0 违例）**，严格发布边界 `G3 PASS`（零 `.local/` 入 Git）。

---

## 4. 音频语义保真合约（Audio-Semantic Fidelity Contract）

### 4.1 例句音频文本原子全等校验（`audioEx` / `audioEx2`）

为永久杜绝“88 样板词展示红宝书例句却朗读 Word Atlas 例句音频”的跨源错播，全量与样板词库必须满足：

- **文本规范化函数 `normalizeSentenceText(s)`**：
  1. 将弯单引号 `’`/`‘` 归为 `'`，弯双引号 `“`/`”` 归为 `"`；
  2. 全部转小写；
  3. 非 `[a-z0-9']` 字符替换为空格；
  4. 折叠连续空白并首尾去空。
- **强绑定规则**：
  - 若 `word.audioEx !== null`，则 `word.examples[0]?.en` 必须非空，且其解析出的 Open Atlas 音频 slug 对应 `data/word-atlas.json` 中 `ex[0].en` 的规范化文本必须与 `word.examples[0].en` **严格全等**。
  - 若 `word.audioEx2 !== null`，则 `word.examples[1]?.en` 必须非空，且与对应 `ex[1].en` 的规范化文本**严格全等**。
  - 100 词样板（`sampleSeq !== null`）默认展示红宝书例句；除非将来为该句录制或匹配到完全同文的实录 MP3，否则 `audioEx` 与 `audioEx2` **必须恒为 `null`**，运行时由 Web Speech 朗读对应展示文本。

### 4.2 英美拼写与等价读音映射规则

- 公开词头音频（CC BY 4.0 `public/atlas/audio/{uk,us}/<slug>.mp3`）仅允许对**读音完全等价**的英美拼写与连字符变体做显式白名单映射（21 组）：`skeptical→sceptical`、`characterise→characterize`、`speciality→specialty`、`fulfill→fulfil`、`fiber→fibre`、`center→centre`、`harbor→harbour`、`odor→odour`、`labour→labor`、`meter→metre`、`enroll→enrol`、`cozy→cosy`、`distill→distil`、`mould→mold`、`millimeter→millimetre`、`neighbor→neighbour`、`sulfur→sulphur`、`tumor→tumour`、`color→colour`、`e-mail→email`、`dishonor→dishonour`。当且仅当映射目标同时提供 `ex[0]`/`ex[1]` 原文与对应录音时，方可成对继承例句文本与 `audioEx`/`audioEx2`，严禁只挂音频不配同文例句。
- 本机 DEV 合并词条音频（如 `a/an`、`okay/OK`）：当开放 Word Atlas 无对应词头录音时，由 `scripts/build_audio_map.py` 兼容解析 APKG 合并词条模型（含 `aria-label` 口音标记）映射至 `.local/redbook-2027/unpacked/`，经 DEV 专属路由 `/local/audio/<id>/{uk|us}` 达成 6,529/6,529（100.00%）本机发音覆盖，严禁将其混入生产公开字段。
- 严禁对反义词缀词、重音迁移的异形派生词或假朋友词执行音频近似回退。

### 4.3 IPA 完备性、纯文本洁净与播放回退链路合约

1. **IPA 100% 完备且零 HTML 标签泄露**：100 词样板与 6,529 词完整目录必须保持 `missingUkIpa === 0` 且 `missingUsIpa === 0`（禁止空字符串）；同时 `ipaUk` 与 `ipaUs` 必须为纯文本音标，**严禁包含任何 `<`、`>` HTML 残留标签**（防止合并词条字段如 `</p></section><section><strong>...` 污染前端渲染）或 UTF-8 解码损坏字符（`\uFFFD`）。
2. **双口音可见性**：即便某词英美音标字符串相同（完整目录 1,010 词、样板 4 词），详情页仍保留英/美实录切换或双按钮，因为两者实录音频与语调仍有区别。
3. **四级播放回退链**（`src/lib/audio.ts`）：
   - L1：首选口音实录 MP3（DEV 本地优先 `/atlas/audio/...` 或 `/local/audio/...`；Prod 走锁定 commit CDN 或样板 blob）；
   - L2：显式配置的 `fallbackUrls`（镜像站或另一口音实录）；
   - L3：可选自定义 TTS URL（`fallbackTtsUrl`）；
   - L4：浏览器 Web Speech API（按 `en-GB`/`en-US` 质量打分优先 Natural/Neural/Google/Apple 优质英语音色，严格排除非英语与滑稽音色；内置加载/起播/最长时长看门狗，支持 `0.72×` 慢速变调保护与 `playSequence` 词→例句连读随时打断不双压环境音）。

### 4.4 本地优先 DEV vs CDN 生产镜像策略

| 字段类别 | 字段名 | 生产态（`!isDev`）合法值域 | 本地开发态（`isDev`）解析行为 |
| --- | --- | --- | --- |
| **生产公开字段** | `imageUrl`, `audioUk`, `audioUs`, `audioEx`, `audioEx2` | `null` 或 `https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@<40-hex>/public/atlas/...` | 由 `src/lib/media.ts` 自动改写为同源 `/atlas/...`（零外网 CDN 失败），并将 CDN 作为运行时 `fallbackSrc` / `fallbackUrls`。 |
| **DEV 专用隔离字段** | `localImageUrl` | 生产构建**严格忽略**（强制视为 `null`） | 仅允许 `/local/visual-approved/rb27-<slug>.webp`（由 Vite middleware 从 `.local/` 提供，带 `Cache-Control: private, no-store`）。 |
| **DEV 专用隔离字段** | `localAudioUk`, `localAudioUs` | 生产构建**严格忽略**（强制视为 `null`） | 仅允许 `/local/audio/rb27-<slug>/(uk\|us)`（由 Vite middleware 从 `.local/redbook-2027/unpacked/` 提供，支持 `Accept-Ranges: bytes`）。 |

**硬红线**：任何 `/local/...`、`.local/...`、`localhost`、`127.0.0.1` 或 `file://` 路径，**严禁**出现在生产字段 `imageUrl`、`audioUk`、`audioUs`、`audioEx`、`audioEx2` 中。

---

## 5. 权利、隐私与发布边界门禁（Rights, Privacy & Release Boundary Gate）

| 数据域 | 仓库/磁盘路径 | 许可与权利属性 | 是否允许入 Git | 运行时访问边界 | 严格禁止行为 |
| --- | --- | --- | --- | --- | --- |
| **域 1：Git 公开开放词库** | `public/atlas/**`, `data/word-atlas.{json,csv}`, `public/brand/**`, `public/sfx/**`, `src/**`, `docs/**` | 代码 `MIT`；Word Atlas 内容 `CC BY 4.0`（署名 `Word Atlas contributors`） | **允许** | 完全公开静态资源 | 禁止删除署名声明；禁止将 Word Atlas 冒充红宝书官方审定释义；禁止篡改 `docs/handoffs/01-95*`。 |
| **域 2：公开 100 词样板包** | `public/resources/vocab-media.zip`（`*.zip` 忽略）, `public/redbook/catalog.json`（`public/redbook/` 忽略） | 样板精选（CC BY 4.0 图 + 项目原创水粉图 + 自编简明释义 + 样板音频） | **禁止入 Git**（仅本机与 AppDeploy 打包） | 游客模式免登录加载 100 词 | 禁止将 6,529 词塞入样板包；禁止退回遗留 SVG 塞入 `vocab-media.zip`。 |
| **域 3：本机私有工作区** | `.local/redbook-2027/**`, `.local/visual-expansion/**`, `.local/image-audit/**`, `.local/appdeploy-payload/**` | Redbook/APKG 源派生与本地审核资产，**无再分发书面许可** | **严禁入 Git**（`.gitignore` 强制排除） | 仅限本机 `vite` DEV middleware（`private, no-store`） | 禁止复制到 `public/`、`dist/` 或任何 Git 跟踪路径；禁止上传 APKG 或完整派生 JSON 至 GitHub。 |
| **域 4：受保护线上运行时与凭据** | AppDeploy `https://app-khmhom.v2.appdeploy.ai/`；本机 `appdeploy.auth-login.json`, `.env*`, `*.keystore/jks/p12/pfx` | 30 名额产品访问控制（**非**内容再分发授权）；私钥与令牌属高敏凭据 | **凭据严禁入 Git** | 须登录 + 实时通过 `POST /api/join` 名额门禁后分 27 块加载，IndexedDB 缓存不可绕过授权 | 禁止在取得书面授权前扩大名额或公开完整目录 API；禁止提交凭据、签名密钥与个人学习备份。 |

---

## 6. 自动化门禁与 CI 验证矩阵（Automated Gate & CI Matrix）

本规范的所有核心约束均已工程化为可执行门禁 `scripts/check_semantic_engineering_spec.mjs`，支持在**干净克隆仓库（无 `.local/` 与 `public/redbook/`）**与**完整本机工作区**双模式下运行：

- 干净克隆模式（默认）：公开必检套件（`G1`–`G4`）严格执行，私有/打包产物缺失时以 `skipped_absent` 优雅降级并明确标注，不造成假失败。
- 本机完整模式（默认自动探测，或传 `--strict-local` 强制要求存在）：自动激活全部 8 大套件（`G1`–`G8`），输出人类可读摘要表与结构化 JSON 报告；任意一条硬规则违例即返回非零退出码 `1`。

| 门禁编号 | 检查套件名 | 对应公理/章节 | 运行条件 | 核心自动化断言 | 单元测试覆盖（`src/atlas/semanticSpec.test.ts`） |
| --- | --- | --- | --- | --- | --- |
| **G1** | `open_atlas_integrity` | A1, A6 / §2.2, §5 | **始终必跑** | `public/atlas/index.json` 与 `data/word-atlas.json` 词数一致（7,298）；抽样/索引核验 `img/` 与 `thumb/` 为合法 WebP 尺寸。 | `parseWebpDimensions`（VP8/VP8L/VP8X 与损坏头拒收） |
| **G2** | `blind_quiz_zero_leak` | A4 / §1 | **始终必跑** | 静态核验 `src/pages/Learn.tsx` 中 `picture`、`recall`、`spell` 三类盲测步骤均向 `<Illustration>` 传入 `concealWord`，且 `Illustration.tsx` 实现 `concealWord` 隐藏逻辑。 | `validateBlindQuizSourceCode`（缺漏 `concealWord` 时拦截） |
| **G3** | `rights_and_release_boundary` | A6 / §5 | **始终必跑** | 校验 `.gitignore` 包含 `.local/`、`public/redbook/`、`appdeploy.auth-login.json`、`.env`、`*.keystore/jks/p12/pfx`；校验 `git ls-files` 零追踪私密/密钥/APKG 路径。 | `validateGitignoreRules`、`validateTrackedFilesBoundary` |
| **G4** | `spec_document_presence` | §1–§6 | **始终必跑** | 校验 `docs/SEMANTIC_ENGINEERING_SPEC.md` 存在且包含 1–6 核心章节标题，防止规范文档被误删或截断。 | 文档完整性断言 |
| **G5** | `sample_media_pack` | A1, A4 / §2.2, §5 | 存在 `public/resources/vocab-media.zip` 时必跑 | `media-manifest.json` 版本与计数准确；**100/100 样板图全为 `512×512` WebP（`0` 张遗留 SVG）且单图 `1 KB..150 KB`**；200 个 UK/US 音频全为合法 MP3；23 张品牌图 + 19 个音效完整。 | `validateSampleMediaPackBuffer`（含非法 SVG、非 512 尺寸、超体积、损坏 MP3 拦截） |
| **G6** | `sample_catalog_integrity` | A5 / §4.3 | 存在 `public/redbook/catalog.json` 时必跑 | 100 词样板 `seq 1..100` 连续唯一；UK/US IPA、中文释义、例句、译文、记忆提示 100% 非空、**零 `<`/`>` HTML 标签泄露**且零 UTF-8 乱码（`?` / `\uFFFD`）。 | `validateIpaFields`、样板目录结构与 UTF-8 校验 |
| **G7** | `full_catalog_semantic_fidelity` | A2, A3, A5, A6 / §2, §4 | 存在 `.local/redbook-2027/app-catalog-6529.json` 时必跑 | ① 6,529 词 `bookOrder 1..6529` 连续、ID 唯一、UK/US IPA 零缺失且**零 `<`/`>` HTML 标签泄露**；② `visualStatus === "hold"` 及 v10 全部 97 条 hold 严禁挂载 Word Atlas `imageUrl`；③ 零反义词缀 / 零假朋友 Word Atlas `imageUrl`；④ **全量 6,529 词（含 100 样板词）`audioEx`/`audioEx2` 文本原子全等零错配**；⑤ 生产与 DEV URL 严密隔离；⑥ 已挂载的本地 `normalized/*.webp` 全为 `512×512` 且 $\le 150\text{ KB}$。 | `isAntonymAffixMismatch`、`validateFalseFriend`、`validateHoldImmutability`、`validateIpaFields`、`validateAudioExampleBinding`、`validateProdVsLocalUrlBoundary` |
| **G8** | `semantic_ledger_integrity` | A1–A3, A6 / §2, §3 | 存在 `.local/image-audit/semantic-promo-20261201/approved-matches.json` 时必跑 | ① `approved + excluded === 6529` 且 ID 互斥唯一；② 零 v10 `hold` 由 Word Atlas 晋级；③ 零假朋友由 Word Atlas 晋级；④ 零反义词缀错配；⑤ 零纯语法功能词落入自动层（`tier1_*`/`tier2_*`）；⑥ 许可证与来源一致（含 Openverse/Wikimedia 开放授权与 `creator`/`sourceUrl` 署名）且 `localPath` 磁盘文件存在；⑦ `selectionMode === "best-of-5"` 记录满足 `candidateCount >= 5`、`1 <= selectedCandidate <= candidateCount`（拦截 `REGEN`/越界）与非空 `selectionRationale`；⑧ `selectionMode === "jury-5-to-critique-gen"` 记录满足 `searchedCandidateCount >= 5`、合法多风格 `styleTag`、完整三评委 `juryVotes`（`semantic`/`impact`/`craft`）与非空 `selectionRationale`，并在指标中分别报告 `bestOf5EntriesChecked` 与 `juryCritiqueGenEntriesChecked`。 | `validateLedgerEntry`、`validateBestOfNSelectionEntry`、`validateJuryCritiqueGenEntry`、`normalizeStyleTag`（全分支拒收与兼容放行测试） |

### 标准执行命令（Windows PowerShell）

```powershell
# 1. 运行语义工程自动化门禁（默认干净克隆友好；本机自动全检 G1-G8）
npm.cmd run check:semantic-spec

# 2. 输出纯机器可读 JSON 报告（适合 CI 或脚本汇总）
npm.cmd run check:semantic-spec -- --json

# 3. 本机严格模式（要求私有目录与样板包全部就绪并通过）
npm.cmd run check:semantic-spec -- --strict-local

# 4. 运行含语义门禁单测在内的全部前端单元测试
npm.cmd test

# 5. 运行开放词库校验与生产构建校验
npm.cmd run check:atlas
npm.cmd run build
```
