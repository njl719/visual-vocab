# Handoff 04: 样板发音接入与例句补齐

- Date: 2026-11-03
- Project root: C:\Users\南金林\Desktop\Visual Vocab
- Branch: visual-vocab（改动未提交，与 handoff 01–03 的改动一起留在工作区）
- 前序交接：`2026-11-03-03-browser-verification-and-rebrand.md`

## Completed

### 1. APKG 自带发音接入 100 词样板（100/100，英美双口音）

- 数据链路：notes 的 `Audio` 字段内含 `<audio data-dictionary-source="oxford|cambridge|webster" data-dictionary-accent="uk|us" src="原始文件名">` 标签 → APKG 媒体清单（`media-index.json` 的 `media` 映射：数字存储名 → 原始文件名）反查 → 实际文件位于 `.local/redbook-2027/unpacked/<数字名>`（无扩展名）。
- 实现（`scripts/build_private_catalog.py`）：
  - `parse_audio_sources()`：解析 Audio 字段 HTML，按口音分组，按声明顺序 + 词典来源优先级（oxford > cambridge > webster）排序。
  - `resolve_audio_files()`：原始文件名 → 数字存储名 → 存在性校验。
  - catalog 每词写入 `uk`/`us` 播放 URL（`/local/media/{uk|us}/N`）；`.local/media-map.json` 对应增加 `uk`/`us` 键。可动态重跑，图片例句逻辑不变。
- 中间件（`vite.config.ts`）：存储文件无扩展名导致 MIME 为 octet-stream（iOS Safari 会拒绝播放），新增 MP3 魔数嗅探（ID3 或 MPEG 帧头 → `audio/mpeg`）。

### 2. 缺例句补齐（100/100）

- 源包 Examples 字段提取不到例句的 4 个词：`bacteria`、`balloon`、`administer`、`distinct`。
- 在 `build_private_catalog.py` 中新增 `ORIGINAL_EXAMPLES`：4 条本项目原创例句 + 中文翻译（非复制原书或其他卡包内容）。构建时仅当源提取为空才注入，`words.sample-100.json` 与 schema 校验不受影响。

## Validation evidence

- `python -I scripts/build_private_catalog.py` → `with_word_audio: 100`，`with_examples: 100`，`original_examples: 4`，images 100。
- `curl /local/media/uk/1` → 200 `audio/mpeg`（约 6.7 KB）；`/local/media/us/1` → 200；`/local/media/image/1` 回归不受影响（200 `image/svg+xml`）。
- 浏览器：`new Audio('/local/media/uk/1')` 触发 `loadedmetadata`，时长 ≈ 1.18 s；词卡发音按钮显示英美双 IPA，默认英音播放。
- 回归：`npm test` 21/21；`python -m unittest discover -s tests -p "test_*.py"` 25/25；`npm run build` 通过。

## Incomplete / known issues

1. 例句朗读（`sentenceAudio`）仍为 null——前端 Speak 组件对无 URL 例句的回退行为继承上游，后续可映射源包例句音频或合成。
2. 图片仍为第一轮 emoji 记忆图标（图片 v2 见路线图 Phase 2，等用户试用反馈）。
3. 全量 6,529 词尚未做同样的音频映射（构建脚本已具备该能力，接全量数据时直接复用）。
4. 2 个无定位词（`teem`、`deep-rooted`）仍在隔离审查。
5. 所有改动未提交；建议用户验收样板后统一 commit。

## Rights and handling

- 音频来自 APKG 源包，属源包衍生内容：只通过 `.local/` + 开发服务器私有通道播放，不进 Git、不发布。
- 4 条原创例句为本项目撰写，不受源包授权约束，但当前仍存于本地 catalog，与样板一起保持私有。

## Next steps

1. 用户按路线图 Phase 1 试用样板（发音、图片、例句都在线上了）。
2. 收集反馈后启动图片 v2 或「看图回忆」题型（Phase 2 / Phase 3）。
