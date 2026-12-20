import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildStudyReminderIcs,
  parseReminderTime,
  syncNativeStudyReminder,
} from "./nativeBridge";

test("parseReminderTime validates HH:MM strictly and rejects malformed values", () => {
  assert.deepEqual(parseReminderTime("21:30"), { hour: 21, minute: 30 });
  assert.deepEqual(parseReminderTime("00:05"), { hour: 0, minute: 5 });
  assert.equal(parseReminderTime("24:00"), null);
  assert.equal(parseReminderTime("9:00"), null);
  assert.equal(parseReminderTime("bad"), null);
});

test("buildStudyReminderIcs emits a valid RFC 5545 daily recurring Apple Calendar event", () => {
  const ics = buildStudyReminderIcs("21:15", new Date(2026, 10, 10, 18, 0, 0));
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n"));
  assert.ok(ics.includes("RRULE:FREQ=DAILY\r\n"));
  assert.ok(ics.includes("DTSTART:20261110T211500\r\n"));
  assert.ok(ics.includes("DTEND:20261110T213000\r\n"));
  assert.ok(ics.includes("BEGIN:VALARM\r\n"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
});

test("syncNativeStudyReminder invokes Capacitor LocalNotifications cleanly when present", async () => {
  let scheduledHour = -1;
  let canceledId = -1;
  const prevWin = (globalThis as { window?: unknown }).window;
  Object.defineProperty(globalThis, "window", {
    value: {
      Capacitor: {
        isNativePlatform: () => true,
        getPlatform: () => "ios",
        Plugins: {
          LocalNotifications: {
            requestPermissions: async () => ({ display: "granted" }),
            cancel: async (opts: { notifications: { id: number }[] }) => {
              canceledId = opts.notifications[0].id;
            },
            schedule: async (opts: { notifications: { schedule: { on: { hour: number } } }[] }) => {
              scheduledHour = opts.notifications[0].schedule.on.hour;
            },
          },
        },
      },
    },
    configurable: true,
    writable: true,
  });
  try {
    const res = await syncNativeStudyReminder(true, "20:45");
    assert.equal(res.ok, true);
    assert.equal(res.channel, "capacitor");
    assert.equal(canceledId, 202701);
    assert.equal(scheduledHour, 20);
  } finally {
    Object.defineProperty(globalThis, "window", { value: prevWin, configurable: true, writable: true });
  }
});
