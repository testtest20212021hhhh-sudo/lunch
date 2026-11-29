import { randomUUID } from "crypto";
import { and, eq, sql } from "drizzle-orm";
import { userCoupons, users } from "@/db/schema";
import type { Tx } from "@/lib/db-types";

export type CouponType =
  | "FREE_SIUMEI_25"
  | "FREE_DELIVERY_3"
  | "CASH_3_MIN30"
  | "CASH_5_MIN50"
  | "CASH_10_MIN100";

export type CouponTemplate = {
  type: CouponType;
  label: string;
  amount: number;
  minSpend: number;
  restrictedRestaurant: string | null;
  note: string;
};

export const COUPON_TEMPLATES: Record<CouponType, CouponTemplate> = {
  FREE_SIUMEI_25: {
    type: "FREE_SIUMEI_25",
    label: "免費燒味飯現金券",
    amount: 25,
    minSpend: 0,
    restrictedRestaurant: "SIUMEI",
    note: "限燒味飯店使用",
  },
  FREE_DELIVERY_3: {
    type: "FREE_DELIVERY_3",
    label: "免運費券",
    amount: 3,
    minSpend: 0,
    restrictedRestaurant: null,
    note: "抵銷基本運費",
  },
  CASH_3_MIN30: {
    type: "CASH_3_MIN30",
    label: "滿 $30 減 $3 現金券",
    amount: 3,
    minSpend: 30,
    restrictedRestaurant: null,
    note: "單筆滿 $30 可用",
  },
  CASH_5_MIN50: {
    type: "CASH_5_MIN50",
    label: "滿 $50 減 $5 現金券",
    amount: 5,
    minSpend: 50,
    restrictedRestaurant: null,
    note: "單筆滿 $50 可用",
  },
  CASH_10_MIN100: {
    type: "CASH_10_MIN100",
    label: "滿 $100 減 $10 現金券",
    amount: 10,
    minSpend: 100,
    restrictedRestaurant: null,
    note: "單筆滿 $100 可用",
  },
};

/** 金會員 $100 派發之 23 張券，總值 $170 */
export const GOLD_PACK: CouponType[] = [
  ...Array(4).fill("FREE_SIUMEI_25"),
  ...Array(10).fill("FREE_DELIVERY_3"),
  ...Array(5).fill("CASH_3_MIN30"),
  ...Array(3).fill("CASH_5_MIN50"),
  ...Array(1).fill("CASH_10_MIN100"),
] as CouponType[];

export function goldPackValue(): number {
  return GOLD_PACK.reduce((sum, t) => sum + COUPON_TEMPLATES[t].amount, 0);
}

type Db = Tx;

function newCouponId(): string {
  return `c_${randomUUID().replace(/-/g, "").slice(0, 20)}`;
}

/** 以交易方式派券（原子性：與訂單／帳戶狀態同步提交） */
export async function issueCoupons(
  tx: Db,
  userId: string,
  types: CouponType[],
  reason: string
): Promise<void> {
  if (!types.length) return;
  await tx.insert(userCoupons).values(
    types.map((t) => ({
      id: newCouponId(),
      userId,
      couponType: t,
      discountAmount: String(COUPON_TEMPLATES[t].amount),
      minSpend: String(COUPON_TEMPLATES[t].minSpend),
      restrictedRestaurant: COUPON_TEMPLATES[t].restrictedRestaurant,
      status: "AVAILABLE",
      issuedReason: reason,
    }))
  );
}

/** 顧客責任取消：隨機沒收 1 張未使用優惠券（已無則跳過） */
export async function confiscateRandomCoupon(tx: Db, userId: string): Promise<string | null> {
  const rows = await tx
    .select()
    .from(userCoupons)
    .where(and(eq(userCoupons.userId, userId), eq(userCoupons.status, "AVAILABLE")))
    .orderBy(sql`random()`)
    .limit(1);
  if (!rows.length) return null;
  await tx
    .update(userCoupons)
    .set({ status: "CONFISCATED" })
    .where(eq(userCoupons.id, rows[0].id));
  return COUPON_TEMPLATES[rows[0].couponType as CouponType]?.label ?? rows[0].couponType;
}

/** 我方／售罄責任取消：雙倍退券（同款 2 張） */
export async function refundCouponDouble(tx: Db, couponId: string, orderId: string): Promise<number> {
  const rows = await tx.select().from(userCoupons).where(eq(userCoupons.id, couponId)).limit(1);
  if (!rows.length) return 0;
  const src = rows[0];
  const type = src.couponType as CouponType;
  await tx
    .update(userCoupons)
    .set({ status: "USED", usedOrderId: src.usedOrderId ?? orderId })
    .where(eq(userCoupons.id, couponId));
  await issueCoupons(tx, src.userId, [type, type], `雙倍退券・訂單 ${orderId}`);
  return 2;
}

export async function markCouponUsed(tx: Db, couponId: string, orderId: string): Promise<void> {
  await tx
    .update(userCoupons)
    .set({ status: "USED", usedOrderId: orderId })
    .where(and(eq(userCoupons.id, couponId), eq(userCoupons.status, "AVAILABLE")));
}

export async function creditWallet(tx: Db, userId: string, amount: number): Promise<void> {
  if (amount <= 0) return;
  await tx
    .update(users)
    .set({ walletBalance: sql`${users.walletBalance} + ${amount.toFixed(2)}` })
    .where(eq(users.id, userId));
}
