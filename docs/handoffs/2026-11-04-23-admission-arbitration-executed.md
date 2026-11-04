# Handoff 23: 准入策略仲裁落地——命中层直接开放（学习词库 ≈5,286 词）

- Date: 2026-11-04
- Project root: C:\Users\南金林\Desktop\Visual Vocab
- Branch: visual-vocab
- 前序交接：22（策略冲突记录 + ChatGPT 中继）

## 用户仲裁

用户在 AskUserQuestion 中三选一拍板：**「命中层直接开放（推荐）」**——
学习准入从严格门禁切换为：命中层/批次手工设计自动可学，回退层保持门禁，质量靠应用内图片反馈做事后筛除。**此决定为用户本人做出，两个会话均不得再单方面回退**（如需调整请再次询问用户）。

## Completed

1. **`src/atlas/expansion.ts`**：`learningAdmitted()` 恢复仲裁方案——`batchEnabled || (design_source 非 fallback_template 且非空)`；注释记录仲裁日期与依据。
2. **`src/atlas/data.test.ts`**：测试更新为新规则（43/43 全绿）——hit-1/batch-1/approved-1 准入，fallback-1/unknown-1 门禁。
3. **`vite.config.ts`**：
   - 恢复 `batchDefault = "batch_design"`（b001–015 的手工设计属命中层——此前被并行会话置空导致 1,500 张最佳图片被误关）。
   - `watch.ignored` 增加 `**/public/redbook/**`——并行会话的候选图海（十万级文件）曾把 dev server 的 watcher 拖死。
4. **实测验证**：`/local/qa-expansion/index.json` → 准入 5,286 / 门禁 1,243 / 空标记 0；学习词库合计 ≈5,286 词（含 100 样板）。

## 修复过程记录（供排查同类问题）

- 开发服务器两次「挂起」的真相：冷启动模块转换 24 秒 + 首次 index 请求 9 秒，短超时探测误判为挂死；预热后 root 1.3s / index 1.0s。
- `public/redbook/`（ChatGPT 的候选图目录）体量达十万级文件——`dir`/`du` 都跑不完；已加入 watcher 忽略。
- 并行会话在途的 `src/store/cloud.ts`（`@appdeploy/client` 未安装）**当前使 `npm run build` 失败**——非本会话改动，待其完成（或安装该依赖）后恢复。

## Incomplete / known issues

1. `npm run build` 暂时失败（并行会话在途 cloud.ts）——`npm run dev` 与测试不受影响。
2. 回退层 1,243 词保持门禁，等待逐批精设计（Batch 016 模式）或 ChatGPT 中继产出。
3. 扩充词进入学习流的实际体验（5,286 词下的 Today/学习会话）建议用户亲自验证一轮。
4. `gh auth login` 仍未完成；本地备份（交接 22）已覆盖。

## Next steps

1. 用户：开始学习——现在词库里有 5,286 个带图带音的词；遇到弱图用反馈页标记。
2. 并行会话（ChatGPT）：候选图按其流程继续；`.local/chatgpt-inbox/` 中继协议就绪。
3. 任一会话：修复 cloud.ts 构建依赖或等其完成；QA 审核台继续累积人工判定。
