import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { userCoupons } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { RESTAURANTS } from "@/lib/menu";
import { getSettings } from "@/lib/settings";
import { isAlipayOpen } from "@/lib/time";
import Checkout from "@/components/Checkout";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const [cfg, coupons] = await Promise.all([
    getSettings(),
    db.select().from(userCoupons).where(eq(userCoupons.userId, user.id)),
  ]);

  return (
    <Checkout
      user={{
        id: user.id,
        name: user.name,
        className: user.className,
        classNumber: user.classNumber,
        walletBalance: user.walletBalance,
        isGoldMember: user.isGoldMember,
        bannedUntil: user.bannedUntil,
      }}
      restaurants={RESTAURANTS}
      coupons={coupons.map((c) => ({
        id: c.id,
        type: c.couponType,
        amount: Number(c.discountAmount),
        minSpend: Number(c.minSpend),
        restricted: c.restrictedRestaurant,
        status: c.status,
      }))}
      settings={{
        deliveryFee: cfg.delivery_fee,
        promoDeliveryFee: cfg.promo_delivery_fee,
        platformFee: cfg.platform_fee,
        platformWaiveRate: cfg.platform_waive_rate,
        alipayCutoff: cfg.alipay_cutoff,
        break2End: cfg.break2_end,
        etaMinutes: cfg.eta_minutes,
      }}
      alipayOpen={isAlipayOpen(new Date(), cfg.alipay_cutoff)}
    />
  );
}
