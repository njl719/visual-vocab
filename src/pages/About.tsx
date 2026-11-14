import { ArrowUpRight, Download, Github, Heart } from "lucide-react";
import { useAtlas } from "../atlas/context";
import { REPO_URL } from "../config";

export function About() {
  const atlas = useAtlas();
  return (
    <div className="page about">
      <header className="about-hero">
        <div>
          <p className="eyebrow">关于词光</p>
          <h1 className="display">把 6,529 个词，放回你的星图。</h1>
          <p className="lede">
            词光 Visual Vocab 以 2027 版考研英语《红宝书》为目标词库。当前加载 {atlas.count.toLocaleString()} 个词条、{atlas.examples.toLocaleString()} 条例句和 {atlas.illustrated.toLocaleString()} 个可用插图，并用 FSRS 间隔复习安排巩固。
          </p>
          <p className="lede">
            {import.meta.env.DEV
              ? "本机开发预览已加载完整 6,529 词；线上游客体验 100 词，登录后解锁完整词库。线上完整词库通过登录保护的后端分块接口加载，不放入公开静态资源或 GitHub。"
              : "游客可体验 100 词样板；登录后解锁完整 6,529 词。完整词库通过登录保护的后端分块接口加载，不放入公开静态资源或 GitHub。"}
            学习记录保存在本机，可随时导出备份。
          </p>
          <div className="about-actions">
            <a className="btn btn-primary" href={REPO_URL} target="_blank" rel="noreferrer">
              <Github size={18} /> 在 GitHub 上查看
            </a>
            <a className="btn btn-ghost" href="/resources/VisualVocab-1.0.0.apk" download>
              <Download size={18} /> 下载 Android APK
            </a>
          </div>
        </div>
      </header>

      <div className="about-grid">
        <section className="panel">
          <h3 className="eyebrow">为什么记得住</h3>
          <ul className="feature-list">
            <li>
              <b>先看见。</b>已通过语义审核的词条优先显示 GitHub 插图；待审核或暂未找到合适图片的词条不会使用错误配图。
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
            完整词表、IPA 与释义来自经哈希核验后私有保存的 2027 版考研英语《红宝书》社区 Anki 数据；线上完整词库只对登录用户开放，本机开发预览从被 Git 忽略的 .local 读取，不上传到 GitHub 或公开静态资源。636 张 GitHub 配图已通过语义审核，来源与署名：<a href="https://github.com/designfuchen/word-atlas" target="_blank" rel="noreferrer">Word Atlas contributors · designfuchen/word-atlas</a>，<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>，固定提交 c70d57d2b697f4de6ad512c62ba9495c4e5dc61c。待审核、HOLD 或尚未找到合适图片的词条不启用配图；6,377 条自动提取释义仍需逐条人工复核。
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
