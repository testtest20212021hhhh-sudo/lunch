import { randomUUID } from "crypto";
import { and, eq, isNotNull, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { classPromoCodes, orders, settings, userCoupons, users } from "@/db/schema";
import type { Tx } from "@/lib/db-types";
import {
  confiscateRandomCoupon,
  creditWallet,
  markCouponUsed,
  refundCouponDouble,
  type CouponType,
} from "@/lib/coupons";
import { ApiError, type SessionUser } from "@/lib/auth";
import { findItem, RESTAURANT_MAP, type RestaurantKey } from "@/lib/menu";
import { getSettings, num, type SettingsMap } from "@/lib/settings";
import { addHours, addMinutes, hkDateKey, isAlipayOpen, parseHhMm, hkMinutesOfDay } from "@/lib/time";

export const OPEN_STATUSES = ["PENDING_PAYMENT", "CONFIRMED", "PICKED_UP"];

export function newId(): string {
  return randomUUID();
}

export async function nextOrderNumber(tx: Tx): Promise<string> {
  const increment = () =>
    tx
      .update(settings)
      .set({ value: sql`CAST(CAST(${settings.value} AS INTEGER) + 1 AS TEXT)`, updatedAt: new Date() })
      .where(eq(settings.key, "order_counter"))
      .returning();

  let rows = await increment();
  if (!rows.length) {
    // 計數器列尚未建立：以現有最大訂單編號初始化
    const res = (await tx.execute(
      sql`SELECT coalesce(max(NULLIF(regexp_replace(order_number, '[^0-9]', '', 'g'), '')::int), 18) + 1 AS n FROM orders`
    )) as unknown as { rows?: Record<string, unknown>[] };
    const candidate = Number(res.rows?.[0]?.n ?? 19);
    await tx
      .insert(settings)
      .values({ key: "order_counter", value: String(candidate - 1), updatedAt: new Date() })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value: String(candidate - 1), updatedAt: new Date() },
      });
    rows = await increment();
  }
  const n = rows.length ? Number(rows[0].value) : 19;
  return `K${String(n).padStart(3, "0")}`;
}

export async function pickRunner(tx: Tx): Promise<string | null> {
  const res = (await tx.execute(
    sql`SELECT id FROM users WHERE is_active_runner = true AND role = 'RUNNER' ORDER BY random() LIMIT 1`
  )) as unknown as { rows?: Record<string, unknown>[] };
  const row = res.rows?.[0];
  return row?.id ? String(row.id) : null;
}

export type CartLine = { itemId: string; qty: number; note?: string };

export type CheckoutInput = {
  restaurant: RestaurantKey;
  items: CartLine[];
  paymentMethod: "ALIPAY" | "CASH" | "OCTOPUS";
  couponId?: string | null;
  promoCode?: string | null;
  createPromo?: boolean;
  useWallet?: boolean;
  paymentProof?: string | null;
};

export type Quote = {
  itemsSubtotal: number;
  cashDiscount: number;
  couponId: string | null;
  couponLabel: string | null;
  deliveryFee: number;
  promoApplied: boolean;
  promoCode: string | null;
  platformFee: number;
  platformFeeWaived: boolean;
  walletApplied: number;
  totalPayable: number;
};

/** 結帳計算：同班優惠、優惠券、90% 隨機免手續費、錢包抵扣、動態付款閘門 */
export async function computeQuote(
  tx: Tx,
  user: SessionUser,
  cfg: SettingsMap,
  input: CheckoutInput
): Promise<Quote> {
  if (!input.items.length) throw new ApiError("請先選擇餐點");

  const banned = user.bannedUntil && new Date(user.bannedUntil).getTime() > Date.now();
  if (banned) throw new ApiError("帳戶停權中，禁止落單");

  const alipayCutoff = cfg.alipay_cutoff ?? "07:30";
  if (input.paymentMethod === "ALIPAY" && !isAlipayOpen(new Date(), alipayCutoff)) {
    throw new ApiError(`已過 ${alipayCutoff} 支付寶截數，請改用現金或八達通`);
  }
  if (input.paymentMethod === "OCTOPUS") {
    const eligible = user.walletBalance >= 20 || user.isGoldMember;
    if (!eligible) {
      throw new ApiError("需錢包餘額滿 $20 或升級金會員方可使用八達通");
    }
  }

  let subtotal = 0;
  for (const line of input.items) {
    const item = findItem(input.restaurant, line.itemId);
    if (!item) throw new ApiError(`餐點不存在：${line.itemId}`);
    const qty = Math.max(1, Math.min(20, line.qty | 0));
    subtotal += item.price * qty;
    if (item.needsNote && !(line.note ?? "").trim()) {
      throw new ApiError(`「${item.name}」必須填寫指定餸菜備註`);
    }
  }
  subtotal = Math.round(subtotal * 100) / 100;

  // 優惠券
  let cashDiscount = 0;
  let couponId: string | null = null;
  let couponLabel: string | null = null;
  let deliveryWaivedByCoupon = false;
  if (input.couponId) {
    const rows = await tx
      .select()
      .from(userCoupons)
      .where(and(eq(userCoupons.id, input.couponId), eq(userCoupons.userId, user.id)))
      .limit(1);
    const c = rows[0];
    if (!c || c.status !== "AVAILABLE") throw new ApiError("優惠券不存在或已使用");
    const type = c.couponType as CouponType;
    const restricted = c.restrictedRestaurant;
    if (restricted && restricted !== input.restaurant) {
      throw new ApiError("此優惠券限指定餐廳使用");
    }
    if (subtotal < Number(c.minSpend)) {
      throw new ApiError(`未達最低消費 ${c.minSpend}`);
    }
    couponId = c.id;
    couponLabel =
      type === "FREE_SIUMEI_25"
        ? "免費燒味飯現金券"
        : type === "FREE_DELIVERY_3"
          ? "免運費券"
          : type === "CASH_3_MIN30"
            ? "滿 $30 減 $3"
            : type === "CASH_5_MIN50"
              ? "滿 $50 減 $5"
              : "滿 $100 減 $10";
    if (type === "FREE_DELIVERY_3") deliveryWaivedByCoupon = true;
    else cashDiscount = Math.min(Number(c.discountAmount), subtotal);
  }

  // 同班優惠
  let deliveryFee = deliveryWaivedByCoupon
    ? 0
    : num(cfg.delivery_fee, 3);
  let promoApplied = false;
  let promoCode: string | null = null;
  if (input.promoCode) {
    const code = input.promoCode.trim().toUpperCase();
    const rows = await tx
      .select()
      .from(classPromoCodes)
      .where(eq(classPromoCodes.code, code))
      .limit(1);
    const p = rows[0];
    if (!p) throw new ApiError("同班代碼不存在");
    if (p.className !== user.className) throw new ApiError("同班代碼只適用於同班同學");
    if (p.validDate !== hkDateKey()) throw new ApiError("同班代碼已過期（僅限當日午膳）");
    promoApplied = true;
    promoCode = p.code;
    if (!deliveryWaivedByCoupon) deliveryFee = num(cfg.promo_delivery_fee, 2);
  }

  // 90% 隨機免收平台手續費
  const baseFee = num(cfg.platform_fee, 1);
  const rate = num(cfg.platform_waive_rate, 90);
  const roll = Math.random() * 100;
  const platformFeeWaived = roll < rate;
  const platformFee = platformFeeWaived ? 0 : baseFee;

  const beforeWallet = Math.max(
    0,
    Math.round((subtotal - cashDiscount + deliveryFee + platformFee) * 100) / 100
  );
  let walletApplied = 0;
  if (input.useWallet && user.walletBalance > 0) {
    walletApplied = Math.min(user.walletBalance, beforeWallet);
    walletApplied = Math.round(walletApplied * 100) / 100;
  }
  const totalPayable = Math.round((beforeWallet - walletApplied) * 100) / 100;

  return {
    itemsSubtotal: subtotal,
    cashDiscount,
    couponId,
    couponLabel,
    deliveryFee,
    promoApplied,
    promoCode,
    platformFee,
    platformFeeWaived,
    walletApplied,
    totalPayable,
  };
}

export async function createOrder(
  user: SessionUser,
  input: CheckoutInput
): Promise<{ id: string; orderNumber: string }> {
  const cfg = await getSettings();
  const id = newId();

  const result = await db.transaction(async (tx) => {
    const quote = await computeQuote(tx, user, cfg, input);

    if (quote.walletApplied > 0) {
      await tx
        .update(users)
        .set({ walletBalance: sql`${users.walletBalance} - ${quote.walletApplied.toFixed(2)}` })
        .where(eq(users.id, user.id));
    }
    if (quote.couponId) await markCouponUsed(tx, quote.couponId, id);

    if (input.createPromo) {
      const suffix = String(Math.floor(1000 + Math.random() * 9000));
      const code = `${user.className}-${suffix}`.toUpperCase();
      await tx.insert(classPromoCodes).values({
        id: newId(),
        code,
        className: user.className,
        creatorUserId: user.id,
        validDate: hkDateKey(),
      });
    }

    const orderNumber = await nextOrderNumber(tx);

    // 付款全數由錢包支付 => 直接確認
    const fullyPaidByWallet = quote.totalPayable <= 0;
    const status = fullyPaidByWallet ? "CONFIRMED" : "PENDING_PAYMENT";
    const runnerId = fullyPaidByWallet ? await pickRunner(tx) : null;

    await tx.insert(orders).values({
      id,
      orderNumber: `#${orderNumber}`,
      userId: user.id,
      runnerId,
      restaurantType: input.restaurant,
      itemsSnapshot: JSON.stringify(input.items),
      itemsSubtotal: quote.itemsSubtotal.toFixed(2),
      deliveryFee: quote.deliveryFee.toFixed(2),
      platformFee: quote.platformFee.toFixed(2),
      platformFeeWaived: quote.platformFeeWaived,
      walletApplied: quote.walletApplied.toFixed(2),
      appliedCouponId: quote.couponId,
      appliedPromoCode: quote.promoCode,
      totalPayable: quote.totalPayable.toFixed(2),
      paymentMethod: input.paymentMethod,
      paymentProofUrl: input.paymentProof ?? null,
      status,
      note: quote.platformFeeWaived ? "系統幸運全免平台手續費" : null,
    });

    return { id, orderNumber: `#${orderNumber}` };
  });

  return result;
}

async function loadOrder(tx: Tx, orderId: string) {
  const rows = await tx.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!rows.length) throw new ApiError("訂單不存在", 404);
  return rows[0];
}

/** 我方／售罄取消：全額退回錢包 + 雙倍退券 */
export async function cancelOurFault(tx: Tx, orderId: string, reason: string) {
  const order = await loadOrder(tx, orderId);
  if (!OPEN_STATUSES.includes(order.status)) throw new ApiError("訂單已處理，不可重複取消");
  const refund =
    Number(order.totalPayable) + Number(order.walletApplied);
  await creditWallet(tx, order.userId, refund);
  let doubled = 0;
  if (order.appliedCouponId) doubled = await refundCouponDouble(tx, order.appliedCouponId, orderId);
  await tx
    .update(orders)
    .set({
      status: "CANCELLED_OUR_FAULT",
      cancelReason: reason,
      refundedAt: new Date(),
      note: `${reason}・已全額退回錢包 $${refund.toFixed(2)}${doubled ? `・雙倍退券 x${doubled}` : ""}`,
    })
    .where(eq(orders.id, orderId));
  return { refund, doubled };
}

export type CustomerFaultMode = "NONE" | "FOOD_ONLY" | "FULL" | "SCHEDULE_REFUND";

/** 顧客責任取消：作廢已用券 + 隨機沒收 1 張 +（可選）24 小時停權 */
export async function cancelCustomerFault(
  tx: Tx,
  orderId: string,
  reason: string,
  opts: { mode: CustomerFaultMode; banHours?: number; banReason?: string }
) {
  const order = await loadOrder(tx, orderId);
  if (!OPEN_STATUSES.includes(order.status)) throw new ApiError("訂單已處理，不可重複取消");

  const delivery = Number(order.deliveryFee);
  const platform = Number(order.platformFee);
  const payable = Number(order.totalPayable);
  const walletApplied = Number(order.walletApplied);

  let immediate = walletApplied;
  if (opts.mode === "FULL") immediate += payable;
  if (opts.mode === "FOOD_ONLY") immediate += Math.max(0, payable - delivery - platform);
  immediate = Math.round(immediate * 100) / 100;

  const unpaid = order.status === "PENDING_PAYMENT";
  if (immediate > 0 && !(opts.mode === "SCHEDULE_REFUND" && unpaid)) {
    await creditWallet(tx, order.userId, immediate);
  }

  // 已使用之優惠券不予退還（標記已用）+ 隨機沒收 1 張
  if (order.appliedCouponId) await markCouponUsed(tx, order.appliedCouponId, orderId);
  const confiscated = await confiscateRandomCoupon(tx, order.userId);

  let bannedUntil: Date | null = null;
  if (opts.banHours) {
    bannedUntil = addHours(new Date(), opts.banHours);
    await tx
      .update(users)
      .set({ bannedUntil, banReason: opts.banReason ?? reason })
      .where(eq(users.id, order.userId));
  }

  const refundDueAt =
    opts.mode === "SCHEDULE_REFUND"
      ? todayAt(Number(process.env.REFUND_HOUR ?? 16), Number(process.env.REFUND_MINUTE ?? 30))
      : null;

  const parts = [reason];
  if (immediate > 0) parts.push(`已退回錢包 $${immediate.toFixed(2)}`);
  if (refundDueAt) parts.push("支付寶款項排程 16:30 退還");
  if (order.appliedCouponId) parts.push("已使用優惠券不予退還");
  if (confiscated) parts.push(`隨機沒收優惠券：${confiscated}`);
  if (bannedUntil) parts.push(`停權至 ${bannedUntil.toISOString()}`);

  await tx
    .update(orders)
    .set({
      status: "CANCELLED_CUSTOMER_FAULT",
      cancelReason: reason,
      refundDueAt,
      note: parts.join("・"),
    })
    .where(eq(orders.id, orderId));

  return { immediate, confiscated, bannedUntil };
}

function todayAt(hour: number, minute: number): Date {
  // 以香港時間當日 hour:minute 換算為絕對時間
  const now = new Date();
  const hkNow = new Date(now.getTime() + 8 * 3600_000);
  const target = new Date(
    Date.UTC(hkNow.getUTCFullYear(), hkNow.getUTCMonth(), hkNow.getUTCDate(), hour, minute, 0)
  );
  return new Date(target.getTime() - 8 * 3600_000);
}

/** 16:30 到點之支付寶逾時退款自動過帳 */
export async function processDueRefunds(): Promise<number> {
  const due = await db
    .select()
    .from(orders)
    .where(and(isNotNull(orders.refundDueAt), lte(orders.refundDueAt, new Date())));
  const rows = due.filter((o) => !o.refundedAt);
  if (!rows.length) return 0;
  await db.transaction(async (tx) => {
    for (const o of rows) {
      const amount = Number(o.totalPayable) + Number(o.walletApplied);
      await creditWallet(tx, o.userId, Math.round(amount * 100) / 100);
      await tx
        .update(orders)
        .set({ refundedAt: new Date(), note: sql`concat(coalesce(${orders.note}, ''), '・16:30 已退款 $${amount.toFixed(2)}')` })
        .where(eq(orders.id, o.id));
    }
  });
  return rows.length;
}

/** 現場價格浮動結算 */
export async function settleActualPrice(tx: Tx, orderId: string, actual: number) {
  const order = await loadOrder(tx, orderId);
  const listed = Number(order.itemsSubtotal);
  const diff = Math.round((listed - actual) * 100) / 100;
  let credited = 0;
  let subsidy = 0;
  if (diff > 0) {
    credited = diff;
    await creditWallet(tx, order.userId, diff);
  } else if (diff < 0) {
    subsidy = Math.abs(diff);
  }
  await tx
    .update(orders)
    .set({
      actualStorePrice: actual.toFixed(2),
      priceSubsidy: subsidy.toFixed(2),
      note: sql`concat(coalesce(${orders.note}, ''), ${
        diff > 0
          ? `・現場平咗 $${diff.toFixed(2)} 已退回錢包`
          : diff < 0
            ? `・現場貴咗 $${subsidy.toFixed(2)} 由運費／手續費補貼`
            : `・現場價與標價一致`
      })`,
    })
    .where(eq(orders.id, orderId));
  return { credited, subsidy, diff };
}

export async function markConfirmed(tx: Tx, orderId: string) {
  const order = await loadOrder(tx, orderId);
  if (order.status !== "PENDING_PAYMENT") throw new ApiError("訂單狀態不允許確認付款");
  const runnerId = order.runnerId ?? (await pickRunner(tx));
  await tx
    .update(orders)
    .set({ status: "CONFIRMED", runnerId })
    .where(eq(orders.id, orderId));
  return runnerId;
}

/** 派送員已領取餐點 => 即時寫入 ETA */
export async function markPickedUp(tx: Tx, orderId: string, etaMinutes: number) {
  const order = await loadOrder(tx, orderId);
  if (order.status !== "CONFIRMED") throw new ApiError("訂單尚未確認付款");
  const now = new Date();
  await tx
    .update(orders)
    .set({
      status: "PICKED_UP",
      pickedUpAt: now,
      estimatedDeliveryAt: addMinutes(now, etaMinutes),
    })
    .where(eq(orders.id, orderId));
  return addMinutes(now, etaMinutes);
}

export function restaurantOf(type: string): string {
  return RESTAURANT_MAP[type as RestaurantKey]?.name ?? type;
}

export function isBreak2Over(cfg: SettingsMap, d = new Date()): boolean {
  return hkMinutesOfDay(d) >= parseHhMm(cfg.break2_end ?? "11:15");
}

export function serializeOrder(row: typeof orders.$inferSelect) {
  return {
    id: row.id,
    orderNumber: row.orderNumber,
    userId: row.userId,
    runnerId: row.runnerId,
    restaurantType: row.restaurantType,
    items: JSON.parse(row.itemsSnapshot || "[]") as CartLine[],
    itemsSubtotal: Number(row.itemsSubtotal),
    actualStorePrice: row.actualStorePrice === null ? null : Number(row.actualStorePrice),
    deliveryFee: Number(row.deliveryFee),
    platformFee: Number(row.platformFee),
    platformFeeWaived: row.platformFeeWaived,
    walletApplied: Number(row.walletApplied),
    appliedCouponId: row.appliedCouponId,
    appliedPromoCode: row.appliedPromoCode,
    totalPayable: Number(row.totalPayable),
    paymentMethod: row.paymentMethod,
    paymentProofUrl: row.paymentProofUrl,
    octopusMemoTagged: row.octopusMemoTagged,
    cashCollected: row.cashCollected,
    status: row.status,
    cancelReason: row.cancelReason,
    note: row.note,
    priceSubsidy: Number(row.priceSubsidy),
    refundDueAt: row.refundDueAt?.toISOString() ?? null,
    refundedAt: row.refundedAt?.toISOString() ?? null,
    pickedUpAt: row.pickedUpAt?.toISOString() ?? null,
    estimatedDeliveryAt: row.estimatedDeliveryAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export type SerializedOrder = ReturnType<typeof serializeOrder>;

export function customerFaultFor(reason: string): {
  mode: CustomerFaultMode;
  banHours?: number;
} {
  if (reason.includes("餘額不足")) return { mode: "FOOD_ONLY", banHours: 24 };
  if (reason.includes("支付寶")) return { mode: "SCHEDULE_REFUND" };
  return { mode: "NONE" };
}
