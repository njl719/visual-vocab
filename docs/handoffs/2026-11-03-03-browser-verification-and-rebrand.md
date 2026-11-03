# Handoff 03: 浏览器端到端验证、启动修复与品牌清理

- Date: 2026-11-03
- Project root: C:\Users\南金林\Desktop\Visual Vocab
- Branch: visual-vocab（全部改动未提交，与 handoff 01/02 的改动一起留在工作区）
- Base application commit: 19a9bd889d2f642fef1d8d0eef85a3f35e1a66ff
- 本轮新增文档：`docs/feasibility-and-roadmap.md`（可行性与完成度路线图）

## Completed

### 1. 遗留验证（来自 WORDLIST_AUDIT.md Next steps 1–2）

- `npm test`：21/21 通过。
- Python 词库测试（`python -m unittest discover -s tests -p "test_*.py"`）：25/25 通过。
- `npm run build`：通过（JS 385 KB / gzip 124 KB）。
- 真机浏览器（ZCode 内置 Chromium，1280×720）完成全链路验证，详见下文实测记录。

### 2. 修复：启动阻断（最高优先级）

- 现象：应用白屏卡死，`#root` 为空。根因：上游开放图鉴数据（`public/atlas/`）不在本仓库，`loadOpenAtlas()` 拿到 SPA 回退 HTML，JSON 解析抛错；而 `loadPrivateAtlas()` 只在开放图鉴加载成功后才会调用，红宝书私有词库永远无法加载。
- 修复（`src/App.tsx`）：两个数据源独立加载、各自容错；开放图鉴缺失时自动把数据集设置纠正为私有词库；两者都不可用才进入报错屏。
- 结果：无开放图鉴数据时应用直接以「红宝书 100 词样板」启动。

### 3. 修复：本地媒体 MIME 与缓存

- `.svg` 未在 `vite.config.ts` 媒体类型表中声明，图片按 `application/octet-stream` 下发，`<img>` 全部 onError 回退为文字板。
- 浏览器曾缓存旧响应（原 `Cache-Control: private, max-age=3600`），已改为 `private, no-store`（该通道仅为开发服务器/预览服务器私有通道）。
- 现状：`/local/media/image/N` 返回 `200 image/svg+xml`，图片正常渲染。

### 4. 修复：图片答案泄漏（违反设计反目标）

- `docs/superpowers/specs/2026-11-02-visual-vocab-design.md` 反目标明确"不在图片上直接印出英文词头"，但第一轮 SVG 图板印了词头和释义——看图回忆题型等于展示答案。
- 修改 `scripts/build_private_catalog.py` 的 `write_svg`：图板只保留分组配色 + 图标构图，不再含任何文字；重新生成 100 张 SVG 与 catalog/media-map（100 词、96 例句，与改版前一致）。
- `words.sample-100.json` 与上游来源未动，可随时再生成。

### 5. 品牌与文案清理（IELTS → 考研）

- `index.html`：标题、meta description、og 改为「词光 Visual Vocab · 一词一画，牢记考研词汇」；移除指向不存在资源的 preload（`atlas/index.json`）、manifest 与 apple-touch-icon 链接。
- 源码内 10 余处：Logo 组件、开屏动画（含粒子文字 WORD ATLAS → VISUAL VOCAB）、词卡水印、分享图、星图分享文案、今日页/图鉴页/词条页/关于页文案。
- `src/pages/About.tsx`：重写为 Visual Vocab 语境（数据来源、授权边界），删除失效的上游数据下载按钮与缺失的 `brand/og.webp` 引用。
- 新增 `public/favicon.svg`（深色底金星，与主题色一致）。

### 6. 修复：开发服务器挂起

- Vite 文件监视器扫描 `.local/`（6.5 万媒体文件 + 287 MB APKG）导致事件循环阻塞、服务器无响应。
- `vite.config.ts` 增加 `server.watch.ignored: ["**/.local/**"]`。
- 注意：vite.config.ts 修改会触发 Vite 自动重启；若服务器再无响应，先 `taskkill` 5188 端口进程再重启。

## 浏览器实测记录（全部通过）

1. 启动：开屏动画（新文案）→ 引导页（新分级文案）→ 今日页，数据集自动落到红宝书样板（全部词汇 100）。
2. 学习闭环（10 新词会话完整走通）：
   - 初次见面：图片+词头+义项+例句，图片加载成功；
   - 它是什么意思（选义）：作答有"答对了"反馈；
   - 听，是哪个词（听音辨词）：正常出题；
   - 看图，补全这句话（看图补句）：无文字图板 + 挖空例句，图片全程 `imgOk: true`；
   - 答错自动插入「再见一面」重试，步数从 20 动态扩展到 28；
   - 结束页「今天点亮了 10 颗星」。
3. FSRS 与持久化：会话后今日页出现「复习 3」（答错词进入到期队列）；进度存于 `localStorage["word-atlas:v2:redbook-2027-sample-100"]`，与 IELTS 数据集隔离。

## Validation evidence

- `npm test` → 21 pass / 0 fail（修改后重跑）。
- `npm run build` → tsc + vite 通过（修改后重跑）。
- `python -m unittest discover -s tests -p "test_*.py"` → 25 tests OK（修改后重跑）。
- `python -I scripts/build_private_catalog.py` → catalog 100 / images 100 / examples 96。
- `curl http://127.0.0.1:5188/local/media/image/1` → 200, image/svg+xml, cache-control: private, no-store。
- APKG 媒体索引复核：`.mp3` 27,559 个（源包自带朗读音频，发音接入无需额外合成）。

## Incomplete / known issues

1. 2 个无定位词（`teem`、`deep-rooted`）仍在 `.local/redbook-2027/words.unlocated-review.json` 待定位。
2. 4 个样板词缺例句（96/100）。
3. 发音尚未接入：APKG 自带 MP3 需要按词映射到 `/local/media/{uk|us}/N`（media-map.json 已支持，缺映射数据）。
4. 图板仍为第一轮 emoji 记忆图标；场景插画（图片 v2）未开始，规范见 `docs/feasibility-and-roadmap.md` Phase 2。
5. PWA manifest / Service Worker 未加（`index.html` 已预留 favicon）。
6. 全部改动未提交：建议在用户验收样板后统一 commit（仓库无远端推送要求）。

## Rights and handling

- 本轮所有内容改动不涉及红宝书衍生内容进入公开仓库；新图片为项目原创 SVG；`index.html` 删除了上游部署环境的 og:image 引用。
- APKG 源音频（27,559 MP3）属源包衍生内容，映射使用时继续留在 `.local/`，不得发布。

## Next steps（下一位执行者从这里开始）

1. 让用户按 `docs/feasibility-and-roadmap.md` Phase 1 试用样板 3–7 天并收集反馈。
2. 映射 APKG 发音到 100 词样板（写一个从 notes 字段提取音频名的映射脚本，填入 media-map.json 的 `uk/us` 键）。
3. 补 4 个缺例句（需人工按来源核对后写入 words.sample-100.json 并重跑 build_private_catalog.py）。
4. 反馈汇总后启动图片 v2（Phase 2 规范）。
