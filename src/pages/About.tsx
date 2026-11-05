import { ArrowUpRight, Github, Heart } from "lucide-react";
import { useAtlas } from "../atlas/context";
import { REPO_URL } from "../config";

export function About() {
  const atlas = useAtlas();
  return (
    <div className="page about">
      <header className="about-hero">
        <div>
          <p className="eyebrow">关于词光</p>
          <h1 className="display">一词一画，牢记考研词汇。</h1>
          <p className="lede">
            词光 Visual Vocab 以 2027 版考研英语《红宝书》为目标词库，当前线上开放 {atlas.count.toLocaleString()} 个经核验的样板词条。每个词配有原创记忆插画、精简释义、例句和英美发音，并用 FSRS 间隔复习安排巩固。学会一个，就在你的星图上点亮一颗星。
          </p>
          <p className="lede">学习记录保存在当前浏览器本地，可随时导出备份。线上只发布这 100 个样板词及其配套媒体；完整红宝书资料和未审核扩充批次均未发布。</p>
          <div className="about-actions">
            <a className="btn btn-primary" href={REPO_URL} target="_blank" rel="noreferrer">
              <Github size={18} /> 在 GitHub 上查看
            </a>
          </div>
        </div>
      </header>

      <div className="about-grid">
        <section className="panel">
          <h3 className="eyebrow">为什么记得住</h3>
          <ul className="feature-list">
            <li>
              <b>先看见。</b>每个词都有一幅画，画的就是第一句例句里发生的事。
            </li>
            <li>
              <b>再想起。</b>选义、看图补句、听音辨词、拼写，从认得走到会写。
            </li>
            <li>
              <b>刚好在快忘时重逢。</b>FSRS 是新版 Anki 用的开源记忆算法，只在你快要遗忘时安排复习。
            </li>
            <li>
              <b>分数诚实。</b>只算第一次作答。答错的词会换个题型再见一面，但不会抬高正确率。
            </li>
            <li>
              <b>本地优先，云端可选。</b>游客数据保存在浏览器；登录后可在自己的设备间同步，随时导出备份。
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
            词表与例句溯源自 2027 版考研英语《红宝书》的社区 Anki 导出包（哈希校验后私有保存，见 <code>docs/WORDLIST_AUDIT.md</code>）；精简释义为本项目重写；视觉记忆图为原创的第一轮记忆图标，后续升级为完整场景插画。所有词条经过结构与来源的自动校验，但没有逐条对照纸质书审校。
          </p>
          <p className="muted">词光不是官方考研词表，也不承诺提分。它只想把背单词这件事，做得好看一点、扎实一点。</p>
        </section>

        <section className="panel">
          <h3 className="eyebrow">给开发者</h3>
          <p className="muted">
            仓库里是应用代码、红宝书词库 Schema 与校验器（<code>data/redbook-2027/</code>、<code>scripts/</code>、<code>tests/</code>）；红宝书原始资料与生成的私有数据保存在被 Git 忽略的 <code>.local/</code>，不对外分发。基于本项目代码做自己的词库应用时，请遵守上游 MIT 许可与内容授权边界。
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
