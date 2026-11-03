# Handoff 09：场景图完整显示与图片质量反馈

- 日期：2026-11-03
- 项目：Visual Vocab
- 目录：C:\Users\南金林\Desktop\Visual Vocab
- 设备：LAPTOP-SD9M89R4
- RDC 账户：3472118136@qq.com（3472）
- 分支：visual-vocab
- 基础提交：19a9bd889d2f642fef1d8d0eef85a3f35e1a66ff
- 本轮没有 commit / push；既有脏工作区完整保留。

## 1. 本轮判断

联系表审查暴露出一个此前自动化测试没有覆盖的实际 UI 问题：原图是 640×480（4:3），但通用 `.illo` 使用正方形容器和 `object-fit: cover`，所以学习页初见词卡和图片题裁掉了画面左右边缘。联系表使用 contain，因此此前的联系表检查没有发现此问题。

当前 100 张图整体是统一、清爽的原创 2D SVG，但部分构图存在重复、抽象概念依赖符号堆叠等问题。图像“能加载”不代表“能记住”，不应据此提前扩展 6,529 张。

## 2. 完成内容

### 2.1 大图比例修复
- 初见词卡 `.entry-art .illo`：4:3，图片 contain。
- 看图选择 `.prompt-picture .illo`：宽度上限 420px，4:3，contain。
- 拼写与看图默写 `.spell-art`：4:3，contain。
- 列表、反馈、总结等小缩略图仍为方形，维持 cover，避免破坏现有网格。

### 2.2 图片质量反馈
- 新增 `ImageFeedback = clear | unclear | misleading`。
- Progress 新增 `imageFeedback: Record<string, ImageFeedback>`。
- `sanitizeProgress` 只接受三种值，旧版数据缺字段时自动得到空对象。
- `withImageFeedback(progress, id, rating)` 是纯更新函数。
- 看图选择 / 看图默写题答题反馈中增加三个选项：
  - 清楚易记
  - 不够直观
  - 容易误解
- 选项可以更改，当前值有选中状态；说明文字明确其不影响答题评分。
- 图片反馈与 FSRS 卡片、mistakes、客观答题成绩、初见自评分离。
- 反馈保存在本地 Progress，可随既有备份导出/导入，不引入服务器或新依赖。

## 3. 修改文件

- `src/store/store.ts`：ImageFeedback 类型、Progress 字段、旧数据清洗、纯更新 helper。
- `src/store/imageFeedback.test.ts`：有效值、非法值、旧数据兼容、FSRS 隔离测试。
- `src/pages/Learn.tsx`：看图题反馈控件。
- `src/styles/app.css`：大图 4:3 完整显示与反馈控件样式。
- `scripts/verify-intro-rating.mjs`：增加 Edge 大图比例、object-fit、视口边界检查。
- `docs/learning-model.md`：记录反馈语义。
- `docs/feasibility-and-roadmap.md`：更新当前状态和后续路线。
- `README.md`：补充本阶段记录。
- `docs/superpowers/specs/2026-11-03-scene-display-and-feedback-design.md`：设计说明。
- `docs/superpowers/plans/2026-11-03-scene-display-and-feedback.md`：实施计划。
- `.superpowers/sdd/2026-11-03-scene-display-and-feedback/progress.md`：进度 ledger。

## 4. 验证证据

| 检查 | 结果 |
|---|---|
| 前端单元测试 | 31/31 PASS |
| Python 全量测试 | 32/32 PASS |
| 红宝书 JSON Schema | 100 词 PASS |
| 场景专项测试 | 7/7 PASS |
| TypeScript + Vite 生产构建 | PASS |
| Edge 1280×900 | PASS：初见大图 4:3、contain、无视口溢出 |
| Edge 390×844 | PASS：初见大图 4:3、contain、无视口溢出 |
| 初见自评回归 | PASS：认识/记错了持久化、记错优先、无 FSRS 污染 |
| git diff --check | PASS，仅 LF/CRLF 提示 |

## 5. 尚未完成 / 未声称

- 图片反馈控件已经实现并通过数据层单测，但尚未对完整 picture / recall 答题流程进行独立浏览器端到端自动化。
- 尚未证明图片能提高长期延迟回忆。
- 尚未对 100 张图逐一做人工语义准确性验收。
- 没有把图片升级为照片级 AI 图，也没有扩展全量图。
- 没有提交或推送。

## 6. 下一步建议

1. 用户实际使用 100 词样板，重点给抽象词和多义词的图片反馈。
2. 读取本地 `imageFeedback`，整理出 unclear / misleading 词条清单。
3. 只对确实误导或无法表达义项的图做定点重绘，并保留修订原因。
4. 对多义词增加义项级场景，不把多个意思挤进一个难懂的拼贴图。
5. 用户确认样板图质量后，才启动每批 100–200 词的扩展。
6. 先审查累计 Git diff 与私有数据边界，再考虑提交。不要 reset / clean / commit / push 整个工作区。

## 7. 复现命令

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run test:ui:intro
python -m unittest discover -s tests -p "test_*.py" -v
npm.cmd run check:redbook-schema
npm.cmd run check:scenes
git diff --check
```

