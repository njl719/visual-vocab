# iPhone / iOS 轻量原生封装指南（Capacitor）

词光 Visual Vocab 已内置前端原生桥接层（`src/lib/nativeBridge.ts`）与根目录配置文件（`capacitor.config.ts`）。若需在 iPhone 上长期作为离线主力词汇 App 使用，可通过 **Capacitor** 套一层极轻量的 WKWebView 原生壳，一次性解决以下两个 Safari/PWA 系统限制：

1. **彻底摆脱 iOS Safari 7 天未访问自动清理 IndexedDB / localStorage 缓存策略**（原生 App 容器内离线词库与 6,529 词学习记录永久持久化）。
2. **获得系统级本地推送提醒（LocalNotifications）与无 CORS 限制的 WebDAV 同步**。

---

## 零编译即时方案（当前即可在 iPhone 使用）

在尚未用 Xcode 编译原生包前，词光已为 iPhone 用户提供两项即开即用的替代能力（在 **我的** 页面开启）：

- **添加到主屏幕 + 存储持久化申请**：Safari 分享 →「添加到主屏幕」，并在「我的 → 离线缓存」点击「下载离线包」与「申请存储持久化」。
- **一键导出 iPhone 每日日历提醒（`.ics`）**：在「我的 → 每日复习提醒」设置时间并点击「导出 iOS 日历提醒 (.ics)」，导入 Apple 日历即可每天准时弹窗提醒并直达词光。

---

## Capacitor iOS 原生封装步骤（需 macOS + Xcode 15+）

### 1. 构建根路径全量离线静态包

在项目根目录执行（确保 `.local/redbook-2027/app-catalog-6529.json` 等本机资产已就绪）：

```bash
npm run build:public-site -- --base /
```

这会在 `.local/public-site-dist/` 生成包含 6,529 词分块、精修插画 ZIP 与本地发音 ZIP 的完整静态包（与 `capacitor.config.ts` 中的 `webDir` 一致）。

### 2. 安装 Capacitor 依赖并初始化 iOS 工程

> 建议在本地打包分支安装，保持开源 `main` 分支轻量干净。

```bash
npm install @capacitor/core @capacitor/ios @capacitor/local-notifications
npm install -D @capacitor/cli
npx cap add ios
npx cap sync ios
```

### 3. 在 Xcode 中签名并安装到 iPhone

```bash
npx cap open ios
```

在 Xcode 中：
1. 选中 `App` Target → **Signing & Capabilities** → 选择你的 Apple ID 个人开发团队（免费账号可真机调试 7 天，付费开发者账号或 TestFlight 可长期使用）。
2. Bundle Identifier 保持 `com.njl.visualvocab`（或按需修改为你的唯一域名反写）。
3. 确认 `Info.plist` 中已包含本地通知权限描述（`@capacitor/local-notifications` 会自动在首次开启提醒时弹窗申请）。
4. 连接 iPhone 点击 **Run（▶）** 即可安装。

### 4. 已内置自动对接的原生能力

安装并启动后，`src/lib/nativeBridge.ts` 会自动检测到 `window.Capacitor.isNativePlatform() === true`：

- **每日复习提醒**：在「我的 → 学习设置 → 每日复习提醒」切换开关或修改时间时，自动调用 `Capacitor.Plugins.LocalNotifications.schedule` 注册每日重复本地通知（ID `202701`）。
- **离线持久化**：自动识别为原生持久化存储环境，无需担心 Safari 7 天缓存淘汰。
- **跨端同步**：配合「一键同步码」、「GitHub Secret Gist 同步」或「WebDAV 同步」，可在 iPhone、Android、Windows/Mac 浏览器之间双向合并 FSRS 记忆卡、自定义生词本与历史复习日志。
