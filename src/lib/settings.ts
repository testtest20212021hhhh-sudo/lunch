import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";

export const DEFAULT_SETTINGS: Record<string, string> = {
  marquee:
    "堅樂快送・午膳代購開始接受預訂　★　支付寶須於 07:30 前完成轉帳並上載截圖　★　現金／八達通請於第二個小息結束前親臨 404 室繳付　★　金會員 $100 享 $170 優惠券禮包　★　同班拼單運費低至 $2",
  delivery_fee: "3.00",
  promo_delivery_fee: "2.00",
  platform_fee: "1.00",
  platform_waive_rate: "90",
  eta_minutes: "10",
  break2_end: "11:15",
  alipay_cutoff: "07:30",
  refund_time: "16:30",
  order_counter: "18",
};

export type SettingsMap = Record<string, string>;

export async function getSettings(keys?: string[]): Promise<SettingsMap> {
  const rows = await db
    .select()
    .from(settings)
    .where(keys && keys.length ? inArray(settings.key, keys) : undefined);
  const map: SettingsMap = { ...DEFAULT_SETTINGS };
  for (const r of rows) map[r.key] = r.value;
  return map;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await db
    .insert(settings)
    .values({ key, value, updatedAt: new Date() })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}

export function num(v: string | undefined, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}
