import { unzipSync } from "fflate";

const BASE = import.meta.env.BASE_URL;
const BRAND_ASSETS = ["brand/hero.webp", "brand/empty.webp", "brand/listen.webp", "brand/typing.webp"];
const TOPICS = ["arts", "city", "daily", "economy", "education", "emotion", "environment", "government", "health", "history", "media", "nature", "science", "society", "sport", "technology", "thinking", "travel", "work"];
const CUES = ["correct", "wrong", "flip", "page", "complete", "streak", "start", "tap", "key", "twinkle", "fly", "ignite"];
const AMBIENCE = ["stars", "rain", "sea", "forest", "fire", "voyage", "cafe"];

let media: Map<string, string> | null = null;
let loading: Promise<void> | null = null;

/** Load and validate the deliberately small public media pack once per browser session. */
export async function loadMediaPack(): Promise<void> {
  if (media) return;
  if (!loading) {
    loading = (async () => {
      const response = await fetch(BASE + "resources/vocab-media.zip", { cache: "force-cache" });
      if (!response.ok) throw new Error("媒体资源包加载失败（" + response.status + "）");
      const files = unzipSync(new Uint8Array(await response.arrayBuffer()));
      const manifestBytes = files["media-manifest.json"];
      if (!manifestBytes) throw new Error("媒体资源包缺少清单。");
      const manifest = JSON.parse(new TextDecoder().decode(manifestBytes)) as {
        packVersion: number;
        datasetId: string;
        wordCount: number;
        imageCount: number;
        pronunciationCount: number;
      };
      if (
        manifest.packVersion !== 1 ||
        manifest.datasetId !== "redbook-2027-sample-100" ||
        manifest.wordCount !== 100 ||
        manifest.imageCount !== 100 ||
        manifest.pronunciationCount !== 200
      ) {
        throw new Error("媒体资源包与 100 词样板版本不匹配。");
      }

      const required = [
        ...BRAND_ASSETS,
        ...TOPICS.map((name) => "brand/topic-" + name + ".webp"),
        ...CUES.map((name) => "sfx/" + name + ".mp3"),
        ...AMBIENCE.map((name) => "sfx/amb-" + name + ".mp3"),
        ...Array.from({ length: 100 }, (_, i) => "redbook/images/" + String(i + 1).padStart(3, "0") + ".svg"),
        ...Array.from({ length: 100 }, (_, i) => "redbook/audio/" + (i + 1) + "-uk.mp3"),
        ...Array.from({ length: 100 }, (_, i) => "redbook/audio/" + (i + 1) + "-us.mp3"),
      ];
      const missing = required.filter((name) => !files[name]);
      if (missing.length) throw new Error("媒体资源包缺少 " + missing.length + " 个文件。");

      const next = new Map<string, string>();
      for (const [name, bytes] of Object.entries(files)) {
        if (name.endsWith("/") || name === "media-manifest.json") continue;
        const type = name.endsWith(".svg")
          ? "image/svg+xml"
          : name.endsWith(".webp")
            ? "image/webp"
            : name.endsWith(".mp3")
              ? "audio/mpeg"
              : "application/octet-stream";
        const buffer = new ArrayBuffer(bytes.byteLength);
        new Uint8Array(buffer).set(bytes);
        next.set(name, URL.createObjectURL(new Blob([buffer], { type })));
      }
      media = next;
    })().catch((error) => {
      loading = null;
      throw error;
    });
  }
  await loading;
}

/** Resolve a packed media path after loadMediaPack has completed. */
export function mediaUrl(path: string): string | null {
  return media?.get(path) ?? null;
}
