export type RuntimePlatform = "capacitor-ios" | "capacitor-android" | "ios-pwa" | "ios-safari" | "web";

interface CapacitorLocalNotificationsPlugin {
  requestPermissions?: () => Promise<{ display?: string }>;
  cancel?: (opts: { notifications: { id: number }[] }) => Promise<void>;
  schedule?: (opts: {
    notifications: {
      id: number;
      title: string;
      body: string;
      schedule: { on: { hour: number; minute: number }; repeats: boolean; allowWhileIdle?: boolean };
    }[];
  }) => Promise<void>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    LocalNotifications?: CapacitorLocalNotificationsPlugin;
  };
}

const REMINDER_NOTIFICATION_ID = 202701;

function getCapacitor(): CapacitorGlobal | null {
  if (typeof window === "undefined") return null;
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  return cap && typeof cap === "object" ? cap : null;
}

export function detectRuntimePlatform(): RuntimePlatform {
  const cap = getCapacitor();
  if (cap?.isNativePlatform?.()) {
    const p = cap.getPlatform?.();
    if (p === "ios") return "capacitor-ios";
    if (p === "android") return "capacitor-android";
  }
  if (typeof navigator === "undefined" || typeof window === "undefined") return "web";
  const ua = navigator.userAgent || "";
  const isIos = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  if (!isIos) return "web";
  const standalone =
    (navigator as unknown as { standalone?: boolean }).standalone === true ||
    window.matchMedia?.("(display-mode: standalone)").matches;
  return standalone ? "ios-pwa" : "ios-safari";
}

export interface StoragePersistenceStatus {
  supported: boolean;
  persisted: boolean;
  platform: RuntimePlatform;
}

export async function readStoragePersistence(): Promise<StoragePersistenceStatus> {
  const platform = detectRuntimePlatform();
  if (platform === "capacitor-ios" || platform === "capacitor-android") {
    return { supported: true, persisted: true, platform };
  }
  if (typeof navigator === "undefined" || !navigator.storage?.persisted) {
    return { supported: false, persisted: false, platform };
  }
  try {
    const persisted = await navigator.storage.persisted();
    return { supported: true, persisted, platform };
  } catch {
    return { supported: false, persisted: false, platform };
  }
}

export async function requestPersistentStorage(): Promise<StoragePersistenceStatus> {
  const platform = detectRuntimePlatform();
  if (platform === "capacitor-ios" || platform === "capacitor-android") {
    return { supported: true, persisted: true, platform };
  }
  if (typeof navigator === "undefined" || !navigator.storage?.persist) {
    return { supported: false, persisted: false, platform };
  }
  try {
    const persisted = await navigator.storage.persist();
    return { supported: true, persisted, platform };
  } catch {
    return { supported: false, persisted: false, platform };
  }
}

export function parseReminderTime(timeHHMM: string): { hour: number; minute: number } | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(timeHHMM ?? "").trim());
  if (!m) return null;
  return { hour: Number(m[1]), minute: Number(m[2]) };
}

/**
 * Sync daily study reminder to native Capacitor LocalNotifications when running inside
 * an iOS/Android Capacitor shell, or request Web Notification permission in browser/PWA.
 */
export async function syncNativeStudyReminder(
  enabled: boolean,
  timeHHMM: string,
): Promise<{ ok: boolean; channel: "capacitor" | "web" | "none"; message: string }> {
  const parsed = parseReminderTime(timeHHMM);
  if (!parsed) return { ok: false, channel: "none", message: "提醒时间格式无效，请使用 HH:MM（如 21:00）。" };

  const cap = getCapacitor();
  const localNotif = cap?.isNativePlatform?.() ? cap.Plugins?.LocalNotifications : undefined;
  if (localNotif) {
    try {
      await localNotif.cancel?.({ notifications: [{ id: REMINDER_NOTIFICATION_ID }] });
      if (!enabled) {
        return { ok: true, channel: "capacitor", message: "已关闭原生每日复习提醒。" };
      }
      const perm = await localNotif.requestPermissions?.();
      if (perm?.display && perm.display !== "granted") {
        return { ok: false, channel: "capacitor", message: "未获得系统通知权限，请在系统设置中允许词光发送通知。" };
      }
      await localNotif.schedule?.({
        notifications: [
          {
            id: REMINDER_NOTIFICATION_ID,
            title: "词光 · 今日考研词汇复习",
            body: "FSRS 记忆窗口已到，花 10 分钟稳住今天的记忆曲线吧。",
            schedule: { on: parsed, repeats: true, allowWhileIdle: true },
          },
        ],
      });
      return { ok: true, channel: "capacitor", message: `已设置原生每日 ${timeHHMM} 复习提醒。` };
    } catch {
      return { ok: false, channel: "capacitor", message: "原生通知调度失败，请确认已安装 @capacitor/local-notifications。" };
    }
  }

  if (!enabled) return { ok: true, channel: "web", message: "已关闭每日复习提醒。" };

  if (typeof Notification !== "undefined" && Notification.permission === "default") {
    try {
      await Notification.requestPermission();
    } catch {
      // Some iOS Safari contexts disallow Notification.requestPermission outside standalone PWA.
    }
  }
  return {
    ok: true,
    channel: "web",
    message: `已保存每日 ${timeHHMM} 提醒时间；iPhone 网页/PWA 可点击下方「导出 iOS 日历提醒 (.ics)」获得系统级准时弹窗。`,
  };
}

/** Generate an RFC 5545 recurring daily calendar reminder (.ics) compatible with Apple Calendar & iOS Reminders. */
export function buildStudyReminderIcs(timeHHMM: string, now = new Date()): string {
  const parsed = parseReminderTime(timeHHMM) ?? { hour: 21, minute: 0 };
  const pad = (n: number) => String(n).padStart(2, "0");
  const start = new Date(now);
  start.setHours(parsed.hour, parsed.minute, 0, 0);
  if (start.getTime() <= now.getTime()) start.setDate(start.getDate() + 1);
  const end = new Date(start.getTime() + 15 * 60_000);

  const fmtLocal = (d: Date) =>
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const fmtUtc = (d: Date) =>
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Visual Vocab//Kaoyan Daily Reminder//ZH",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:visual-vocab-daily-${pad(parsed.hour)}${pad(parsed.minute)}@njl719.github.io`,
    `DTSTAMP:${fmtUtc(now)}`,
    `DTSTART:${fmtLocal(start)}`,
    `DTEND:${fmtLocal(end)}`,
    "RRULE:FREQ=DAILY",
    "SUMMARY:词光 · 每日考研词汇 FSRS 复习",
    "DESCRIPTION:打开词光 Visual Vocab 完成今日复习与微阅读，守住 FSRS 记忆曲线：https://njl719.github.io/visual-vocab/",
    "URL:https://njl719.github.io/visual-vocab/",
    "BEGIN:VALARM",
    "TRIGGER:PT0M",
    "ACTION:DISPLAY",
    "DESCRIPTION:词光每日考研词汇复习时间到了",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export function downloadStudyReminderIcs(timeHHMM: string): void {
  const ics = buildStudyReminderIcs(timeHHMM);
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `visual-vocab-daily-reminder-${timeHHMM.replace(":", "")}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
