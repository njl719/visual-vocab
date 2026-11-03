# Handoff 16: QA 通过批次接入学习词库的路径

- Date: 2026-11-04
- Project root: C:\Users\南金林\Desktop\Visual Vocab
- Branch: visual-vocab（本轮改动已提交，工作区干净）
- 前序交接：14（碰撞提案）、15（内容异常结案）

## Completed

### 应用侧接入路径（扩充计划"应用集成"契约的实现）

扩充计划规定：只有 `default_learning_enabled=true`（人工 QA 通过）的批次才进入默认学习 UI，按稳定 ID 接入、不重置进度。本轮把这条路径修通——**管线翻转开关的那一刻，词自动进入学习流**：

1. **中间件**：`/local/qa-expansion/index.json` 批次对象透出 `default_learning_enabled`。
2. **纯函数** `src/atlas/expansion.ts` `expansionToWords()`：通过 QA 的批次 → 词条映射（义项=target_sense、记忆线索=tip、批次 SVG 为图；无发音则显式缺省，不冒充）。
3. **合并** `loadPrivateAtlas()`：稳定 ID + 词头双重去重后并入私有词库；数据集 ID 不变（进度无缝延续）；数据集名显示「扩充 N 词」；未通过 QA 的批次完全不出现。
4. **测试** `data.test.ts` 新增 3 例（仅启用批次、字段映射、畸形/禁用跳过）。

### 夹具实测（证据）

- 临时把 b001 manifest 的 `default_learning_enabled` 翻为 true → 应用整页刷新后图鉴 **195 词**（100 样板 + 95 扩充；b001 前 5 词 artifact/audience/bacteria/balloon/boundary 与样板词头重复，被去重正确跳过）。
- `#/w/rb27-radiate-1` 词卡：№ 0101、义项「（使品质或情感）显出，流露」、记忆线索、批次 SVG 图片全部正常渲染（注意：私有词库词卡需用稳定 ID 访问，词头 hash `#/w/<word>` 仅适用上游开放图鉴）。
- 恢复 b001 为 false → 回落 **100 词**。夹具已还原。
- 回归：`npx tsc -b` 0 错误；`npm test` **39/39**；`npm run build` 通过。

### 已知限制

1. 扩充词暂无发音（APKG 音频映射脚本当前只覆盖 100 样板；全量映射属管线侧）。
2. 扩充词 cefr 统一 B1、话题"综合"——接入真实学习流后可按 group 映射话题。
3. 新词进入顺序：排在样板 100 词之后（nextNew 按词库顺序取），符合"样板优先"预期。

## Next steps

1. 并行会话：复核三份提案（交接 13/14/15）→ 修订重渲染 → QA → 批次翻转 `default_learning_enabled`，应用侧零改动即可接入。
2. 用户：`gh auth login`（备份）；每日学词审图。
3. 接入真实批次后观察：全量词加入后的 Today 页加载性能（当前 200 词无感，6,529 词时 index 聚合接口可能需要分页/缓存优化）。
