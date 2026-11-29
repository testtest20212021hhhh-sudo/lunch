import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { classPromoCodes, orders, userCoupons, users } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { handle, ok, readJson } from "@/lib/api";
import { GOLD_PACK, goldPackValue, issueCoupons } from "@/lib/coupons";
import { cancelCustomerFault, processDueRefunds } from "@/lib/orders";
import { getSettings, setSetting } from "@/lib/settings";
import { hkClock, hkDateKey, hkMinutesOfDay, parseHhMm } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    await requireRole("ADMIN");
    const refunded = await processDueRefunds();

    const [cfg, allOrders, allUsers, allCoupons, promos] = await Promise.all([
      getSettings(),
      db.select().from(orders).orderBy(desc(orders.createdAt)).limit(300),
      db.select().from(users).orderBy(users.className, users.classNumber),
      db.select().from(userCoupons),
      db.select().from(classPromoCodes).orderBy(desc(classPromoCodes.createdAt)).limit(50),
    ]);

    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const couponCount = new Map<string, number>();
    for (const c of allCoupons) {
      if (c.status === "AVAILABLE") couponCount.set(c.userId, (couponCount.get(c.userId) ?? 0) + 1);
    }

    const break2Over = hkMinutesOfDay() >= parseHhMm(cfg.break2_end);

    return ok({
      hkClock: hkClock(),
      hkDate: hkDateKey(),
      break2Over,
      break2End: cfg.break2_end,
      alipayCutoff: cfg.alipay_cutoff,
      refundTime: cfg.refund_time,
      autoRefunded: refunded,
      settings: cfg,
      orders: allOrders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        status: o.status,
        restaurantType: o.restaurantType,
        paymentMethod: o.paymentMethod,
        itemsSubtotal: Number(o.itemsSubtotal),
        actualStorePrice: o.actualStorePrice === null ? null : Number(o.actualStorePrice),
        deliveryFee: Number(o.deliveryFee),
        platformFee: Number(o.platformFee),
        platformFeeWaived: o.platformFeeWaived,
        walletApplied: Number(o.walletApplied),
        totalPayable: Number(o.totalPayable),
        octopusMemoTagged: o.octopusMemoTagged,
        cashCollected: o.cashCollected,
        cancelReason: o.cancelReason,
        note: o.note,
        paymentProofUrl: o.paymentProofUrl,
        appliedPromoCode: o.appliedPromoCode,
        refundDueAt: o.refundDueAt?.toISOString() ?? null,
        refundedAt: o.refundedAt?.toISOString() ?? null,
        createdAt: o.createdAt.toISOString(),
        items: JSON.parse(o.itemsSnapshot || "[]"),
        customer: userMap.get(o.userId)
          ? {
              id: o.userId,
              name: userMap.get(o.userId)!.name,
              className: userMap.get(o.userId)!.className,
              classNumber: userMap.get(o.userId)!.classNumber,
              wallet: Number(userMap.get(o.userId)!.walletBalance),
              gold: userMap.get(o.userId)!.isGoldMember,
              coupons: couponCount.get(o.userId) ?? 0,
            }
          : null,
        runner: o.runnerId && userMap.get(o.runnerId)
          ? { id: o.runnerId, name: userMap.get(o.runnerId)!.name }
          : null,
      })),
      users: allUsers.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        className: u.className,
        classNumber: u.classNumber,
        role: u.role,
        wallet: Number(u.walletBalance),
        gold: u.isGoldMember,
        goldExpiresAt: u.goldExpiresAt?.toISOString() ?? null,
        bannedUntil: u.bannedUntil?.toISOString() ?? null,
        banReason: u.banReason,
        activeRunner: u.is_active_runner,
        coupons: couponCount.get(u.id) ?? 0,
      })),
      promos: promos.map((p) => ({
        code: p.code,
        className: p.className,
        validDate: p.validDate,
        creator: userMap.get(p.creatorUserId)?.name ?? "—",
      })),
      goldPack: { count: GOLD_PACK.length, value: goldPackValue() },
    });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const admin = await requireRole("ADMIN");
    const body = await readJson(req);
    const action = String(body.action ?? "");

    if (action === "save_settings") {
      const entries = (body.settings ?? {}) as Record<string, unknown>;
      for (const [k, v] of Object.entries(entries)) {
        if (["marquee", "delivery_fee", "promo_delivery_fee", "platform_fee", "eta_minutes", "break2_end", "alipay_cutoff", "platform_waive_rate"].includes(k)) {
          await setSetting(k, String(v));
        }
      }
      return ok({ ok: true });
    }

    if (action === "topup") {
      const userId = String(body.userId ?? "");
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount <= 0) throw new Error("請輸入有效金額");
      await db
        .update(users)
        .set({ walletBalance: sql`${users.walletBalance} + ${amount.toFixed(2)}` })
        .where(eq(users.id, userId));
      return ok({ ok: true });
    }

    if (action === "activate_gold") {
      const userId = String(body.userId ?? "");
      const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      if (!rows.length) throw new Error("用戶不存在");
      const base = rows[0].goldExpiresAt && rows[0].goldExpiresAt.getTime() > Date.now()
        ? rows[0].goldExpiresAt
        : new Date();
      const expiry = new Date(base.getTime() + 30 * 24 * 3600 * 1000);
      await db.transaction(async (tx) => {
        await tx
          .update(users)
          .set({ isGoldMember: true, goldExpiresAt: expiry })
          .where(eq(users.id, userId));
        await issueCoupons(tx, userId, GOLD_PACK, "金會員開通禮包 $170");
      });
      return ok({ ok: true, expiry: expiry.toISOString() });
    }

    if (action === "toggle_runner") {
      const userId = String(body.userId ?? "");
      const active = Boolean(body.active);
      await db.update(users).set({ is_active_runner: active }).where(eq(users.id, userId));
      return ok({ ok: true });
    }

    if (action === "grant_coupon") {
      const userId = String(body.userId ?? "");
      const type = String(body.type ?? "FREE_DELIVERY_3");
      await db.transaction((tx) =>
        issueCoupons(tx, userId, [type as never], `後台補發・${admin.name}`)
      );
      return ok({ ok: true });
    }

    if (action === "cancel_all_overdue") {
      const cfg = await getSettings();
      const now = hkMinutesOfDay();
      if (now < parseHhMm(cfg.break2_end)) {
        throw new Error(`未到第二個小息結束時間（${cfg.break2_end}），暫不可批量取消`);
      }
      const rows = await db
        .select()
        .from(orders)
        .where(eq(orders.status, "PENDING_PAYMENT"));
      const targets = rows.filter(
        (o) => o.paymentMethod === "CASH" || o.paymentMethod === "OCTOPUS"
      );
      let count = 0;
      for (const o of targets) {
        const done = await db
          .transaction((tx) =>
            cancelCustomerFault(tx, o.id, "第二個小息結束前未繳付", { mode: "NONE" })
          )
          .then(() => true)
          .catch(() => false);
        if (done) count++;
      }
      return ok({ ok: true, cancelled: count, reason: "第二個小息結束前未繳付" });
    }

    throw new Error(`未知動作：${action}`);
  });
}
