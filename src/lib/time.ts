/**
 * 香港時區 (Asia/Hong_Kong, UTC+8) 工具。
 * 所有截數、停權、ETA 判斷必須經由此處，嚴禁使用伺服器預設 UTC。
 */
export const HK_TZ = "Asia/Hong_Kong";

const partsFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: HK_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

export type HkParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

export function hkParts(d: Date = new Date()): HkParts {
  const parts = partsFmt.formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? "0");
  const hour = get("hour");
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: hour === 24 ? 0 : hour,
    minute: get("minute"),
    second: get("second"),
  };
}

/** 例：2026-02-05 */
export function hkDateKey(d: Date = new Date()): string {
  const p = hkParts(d);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** 當日第幾分鐘（0–1439） */
export function hkMinutesOfDay(d: Date = new Date()): number {
  const p = hkParts(d);
  return p.hour * 60 + p.minute;
}

/** 例：07:29:58 */
export function hkClock(d: Date = new Date(), withSeconds = true): string {
  const p = hkParts(d);
  const base = `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
  return withSeconds ? `${base}:${String(p.second).padStart(2, "0")}` : base;
}

/** 例：07:30 */
export function parseHhMm(v: string): number {
  const [h, m] = v.split(":").map((n) => Number(n));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function isAlipayOpen(d: Date = new Date(), cutoff = "07:30"): boolean {
  return hkMinutesOfDay(d) < parseHhMm(cutoff);
}

export function formatHk(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "—";
  return `${hkDateKey(date)} ${hkClock(date, false)}`;
}

export function formatHkFull(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "—";
  return `${hkDateKey(date)} ${hkClock(date)} (UTC+8)`;
}

export function addMinutes(d: Date, minutes: number): Date {
  return new Date(d.getTime() + minutes * 60_000);
}

export function addHours(d: Date, hours: number): Date {
  return new Date(d.getTime() + hours * 3_600_000);
}

/** 停權倒數用：回傳剩餘毫秒（<=0 表示已解封） */
export function msUntil(target: Date | string | null | undefined): number {
  if (!target) return -1;
  const t = typeof target === "string" ? new Date(target) : target;
  return t.getTime() - Date.now();
}

export function humanizeMs(ms: number): string {
  if (ms <= 0) return "已解封";
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
