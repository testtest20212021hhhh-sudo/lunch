import { eq } from "drizzle-orm";
import { db } from "@/db";
import { userCoupons } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { handle, ok } from "@/lib/api";
import { RESTAURANTS } from "@/lib/menu";
import { getSettings } from "@/lib/settings";
import { hkClock, hkDateKey, isAlipayOpen } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    const [user, cfg] = await Promise.all([getCurrentUser(), getSettings()]);
    const coupons = user
      ? await db.select().from(userCoupons).where(eq(userCoupons.userId, user.id))
      : [];
    const now = new Date();
    return ok({
      serverNow: now.toISOString(),
      hkDate: hkDateKey(now),
      hkClock: hkClock(now),
      alipayOpen: isAlipayOpen(now, cfg.alipay_cutoff),
      settings: {
        marquee: cfg.marquee,
        deliveryFee: cfg.delivery_fee,
        promoDeliveryFee: cfg.promo_delivery_fee,
        platformFee: cfg.platform_fee,
        platformWaiveRate: cfg.platform_waive_rate,
        etaMinutes: cfg.eta_minutes,
        break2End: cfg.break2_end,
        alipayCutoff: cfg.alipay_cutoff,
        refundTime: cfg.refund_time,
      },
      user,
      coupons: coupons.map((c) => ({
        id: c.id,
        type: c.couponType,
        amount: Number(c.discountAmount),
        minSpend: Number(c.minSpend),
        restricted: c.restrictedRestaurant,
        status: c.status,
      })),
      restaurants: RESTAURANTS,
    });
  });
}
