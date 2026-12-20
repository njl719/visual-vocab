import { ArrowUpRight, Download, Github, Heart } from "lucide-react";
import { useAtlas } from "../atlas/context";
import { APK_FILENAME, APK_VERSION, IS_PUBLIC_FULL_SITE, REPO_URL } from "../config";

export function About() {
  const atlas = useAtlas();
  const base = (import.meta.env?.BASE_URL ?? "/").replace(/\/$/, "");
  const customArtCount =
    atlas.sourceStats
      ? (atlas.sourceStats.localGeneratedApproved ?? 0) + (atlas.sourceStats.sampleImages ?? 0)
      : Math.max(0, atlas.illustrated - 4104);
  const upstreamArtCount = atlas.sourceStats?.githubImagesApproved ?? 4104;
  return (
    <div className="page about">
      <header className="about-hero">
        <div>
          <p className="eyebrow">关于词光</p>
          <h1 className="display">把 6,529 个词，放回你的星图。</h1>
          <p className="lede">
            词光 Visual Vocab 收录作者自主整理的 2027 考研英语词库。当前加载 {atlas.count.toLocaleString()} 个词条、{atlas.examples.toLocaleString()} 条例句和 {atlas.illustrated.toLocaleString()} 个记忆插图，配合英美发音、助记卡片与 FSRS 间隔复习算法。
          </p>
          <p className="lede">
            {IS_PUBLIC_FULL_SITE
              ? "完整 6,529 词与全量配图、发音已面向所有访问者公开开放，无需注册登录即可直接开始学习；学习记录保存在本机，可随时导出 JSON 备份。"
              : import.meta.env.DEV
                ? "本机开发预览已加载完整 6,529 词；公开版本通过 GitHub Pages 免登录向所有访问者开放。学习记录保存在本机，可随时导出备份。"
                : "完整 6,529 词配合视觉记忆、英美发音与 FSRS 间隔复习。学习记录保存在本机，可随时导出备份。"}
          </p>
          <div className="about-actions">
            <a className="btn btn-primary" href={REPO_URL} target="_blank" rel="noreferrer">
              <Github size={18} /> 在 GitHub 上查看
            </a>
            <a className="btn btn-ghost" href={`${base}/resources/${APK_FILENAME}`} download={APK_FILENAME}>
              <Download size={18} /> 下载 Android APK (v{APK_VERSION})
            </a>
          </div>
        </div>
      </header>

      <div className="about-grid">
        <section className="panel">
          <h3 className="eyebrow">为什么记得住</h3>
          <ul className="feature-list">
            <li>
              <b>先看见。</b>全部 {atlas.illustrated.toLocaleString()} 个词条均配有经过语义与视觉核验的一词一画记忆插图，先看画面再联词义，告别抽象死记。
            </li>
            <li>
              <b>读进考研真题语境。</b>内置 1,030 词熟词僻义标记与高频阅读语境例句；每轮背完自动把本轮词串成 ~150 词考研学术微阅读，边读边查义并完成 2 道语境自测。
            </li>
            <li>
              <b>顽固词靶向攻克。</b>自动识别「反复记错」「280 组易混词」「熟词僻义」三轨特训，并支持批量导入真题阅读生词直通 FSRS。
            </li>
            <li>
              <b>防雪崩的个人 FSRS-6。</b>新版 Anki 同源记忆算法叠加断签防雪崩截流与一键平摊积压复习，还可基于你的历史复习日志在线校准个人 21 维 FSRS 参数。
            </li>
            <li>
              <b>{IS_PUBLIC_FULL_SITE ? "本地优先，免登录跨端同步。" : "本地优先，云端可选。"}</b>
              {IS_PUBLIC_FULL_SITE
                ? "默认免登录离线可用，支持一键压缩同步码、GitHub Secret Gist、WebDAV 双向合并，以及 iPhone 每日 .ics 日历提醒与 Capacitor 原生壳封装。"
                : "游客数据保存在浏览器；支持一键同步码、GitHub Gist、WebDAV 或登录后跨设备合并，随时导出 JSON 备份。"}
            </li>
          </ul>
        </section>

        <section className="panel">
          <h3 className="eyebrow">快捷键</h3>
          <dl className="keys">
            <div>
              <dt>
                <kbd>⌘</kbd>
                <kbd>K</kbd> 或 <kbd>/</kbd>
              </dt>
              <dd>搜索任何词</dd>
            </div>
            <div>
              <dt>
                <kbd>1</kbd>–<kbd>4</kbd>
              </dt>
              <dd>选择答案</dd>
            </div>
            <div>
              <dt>
                <kbd>Enter</kbd>
              </dt>
              <dd>确认 / 继续</dd>
            </div>
            <div>
              <dt>
                <kbd>R</kbd> / <kbd>S</kbd> / <kbd>E</kbd>
              </dt>
              <dd>朗读发音 / 慢速朗读 / 词句连读</dd>
            </div>
            <div>
              <dt>
                <kbd>Tab</kbd>
              </dt>
              <dd>打字与听写时重播发音（Shift+Tab 慢速）</dd>
            </div>
            <div>
              <dt>
                <kbd>←</kbd> <kbd>→</kbd>
              </dt>
              <dd>词卡里切换上一个、下一个</dd>
            </div>
            <div>
              <dt>
                <kbd>Esc</kbd>
              </dt>
              <dd>关闭弹窗</dd>
            </div>
          </dl>
        </section>

        <section className="panel">
          <h3 className="eyebrow">内容从哪里来</h3>
          <p className="muted">
            完整 6,529 词词表、音标、释义、例句、搭配与助记由项目作者自行搜集整理并补齐。其中 {upstreamArtCount.toLocaleString()} 张基础插画与部分发音复用上游开放词库：<a href="https://github.com/designfuchen/word-atlas" target="_blank" rel="noreferrer">Word Atlas contributors · designfuchen/word-atlas</a>（<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>，固定提交 c70d57d2b697f4de6ad512c62ba9495c4e5dc61c）；其余 {customArtCount.toLocaleString()} 张插画（含精修样板与独立管线作品）及补充发音由项目独立制作并通过语义与视觉核验。
          </p>
          <p className="muted">词光不是官方考研词表，也不承诺提分。它只想把背单词这件事，做得好看一点、扎实一点。</p>
        </section>

        <section className="panel">
          <h3 className="eyebrow">给开发者</h3>
          <p className="muted">
            GitHub 仓库（<code>main</code> 分支）包含前端应用源码、FSRS 复习引擎、校验门禁与构建脚本（<code>src/</code>、<code>scripts/</code>、<code>tests/</code>），以 MIT 协议开源；在线网页通过 GitHub Pages（<code>gh-pages</code>）自动托管公开访问。基于本项目开发时，请遵守 MIT 与 CC BY 4.0 署名要求。
          </p>
          <a className="link" href={`${REPO_URL}#readme`} target="_blank" rel="noreferrer">
            阅读文档 <ArrowUpRight size={14} />
          </a>
        </section>
      </div>
      <p className="colophon">
        <Heart size={14} /> 做给每一个在背单词的人。
      </p>
    </div>
  );
}
