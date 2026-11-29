import { eq } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { userCoupons, users } from "@/db/schema";
import { ApiError, getCurrentUser } from "@/lib/auth";
import { handle, ok, readJson } from "@/lib/api";
import { GOLD_PACK, goldPackValue, issueCoupons } from "@/lib/coupons";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    const user = await getCurrentUser();
    if (!user) throw new ApiError("請先登入", 401);
    const coupons = await db.select().from(userCoupons).where(eq(userCoupons.userId, user.id));
    return ok({
      user,
      coupons: coupons.map((c) => ({
        id: c.id,
        type: c.couponType,
        amount: Number(c.discountAmount),
        minSpend: Number(c.minSpend),
        restricted: c.restrictedRestaurant,
        status: c.status,
        reason: c.issuedReason,
        createdAt: c.createdAt.toISOString(),
      })),
      pack: { count: GOLD_PACK.length, value: goldPackValue(), price: 100 },
    });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const user = await getCurrentUser();
    if (!user) throw new ApiError("請先登入", 401);
    const body = await readJson(req);
    const action = String(body.action ?? "");

    if (action === "upgrade_gold") {
      const stillGold =
        user.isGoldMember && user.goldExpiresAt && user.goldExpiresAt.getTime() > Date.now();
      if (stillGold) throw new ApiError("已是有效金會員，無需重複開通");
      if (user.walletBalance < 100) {
        throw new ApiError("錢包餘額不足 $100，請先於 404 室以現金／支付寶增值");
      }

      const expiry = await db.transaction(async (tx) => {
        const rows = await tx
          .select()
          .from(users)
          .where(eq(users.id, user.id))
          .limit(1);
        const current = rows[0];
        const base =
          current?.goldExpiresAt && current.goldExpiresAt.getTime() > Date.now()
            ? current.goldExpiresAt
            : new Date();
        const next = new Date(base.getTime() + 30 * 24 * 3600 * 1000);

        await tx
          .update(users)
          .set({
            walletBalance: sql`${users.walletBalance} - 100`,
            isGoldMember: true,
            goldExpiresAt: next,
          })
          .where(eq(users.id, user.id));

        await issueCoupons(tx, user.id, GOLD_PACK, "金會員開通禮包 $170（自助手續）");
        return next;
      });

      return ok({ ok: true, expiry: expiry.toISOString(), packCount: GOLD_PACK.length });
    }

    throw new ApiError(`未知操作：${action}`, 400);
  });
}
