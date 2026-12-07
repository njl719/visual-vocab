/** User-owned Visual Vocab repository and release metadata. */
export const REPO_URL = "https://github.com/njl719/visual-vocab";
export const PUBLIC_SITE_URL = "https://njl719.github.io/visual-vocab/";
export const APK_VERSION = "1.1.0";
export const APK_FILENAME = `VisualVocab-${APK_VERSION}.apk`;

/** True when built as the open public static site (e.g. GitHub Pages) serving all 6,529 words without login. */
export const IS_PUBLIC_FULL_SITE =
  typeof import.meta !== "undefined" &&
  (import.meta as { env?: Record<string, string | boolean | undefined> }).env?.VITE_PUBLIC_FULL_SITE === "true";
