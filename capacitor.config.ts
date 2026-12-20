/**
 * Capacitor lightweight native shell configuration for iOS / Android packaging.
 * Keeps `src/` zero-dependency until native wrappers are initialized on macOS/Xcode.
 * See `docs/IOS_CAPACITOR_GUIDE.md` for turnkey iOS build, offline persistence,
 * and LocalNotifications setup instructions.
 */
const config = {
  appId: "com.njl.visualvocab",
  appName: "词光 Visual Vocab",
  // Uses the root-path public static bundle (`npm run build:public-site -- --base /`)
  webDir: ".local/public-site-dist",
  bundledWebRuntime: false,
  ios: {
    contentInset: "automatic",
    allowsLinkPreview: false,
    scrollEnabled: true,
    backgroundColor: "#0D1120",
    preferredContentMode: "mobile",
  },
  plugins: {
    LocalNotifications: {
      smallIcon: "ic_stat_icon_config_sample",
      iconColor: "#E8B65A",
      sound: "default",
    },
  },
};

export default config;
