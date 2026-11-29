import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { ApiError, getCurrentUser, requireRole } from "@/lib/auth";
import { handle, ok, readJson } from "@/lib/api";
import {
  cancelCustomerFault,
  cancelOurFault,
  markConfirmed,
  markPickedUp,
  serializeOrder,
  settleActualPrice,
} from "@/lib/orders";
import { getSettings, num } from "@/lib/settings";
import { RESTAURANT_MAP, type RestaurantKey } from "@/lib/menu";
import { hkClock, hkMinutesOfDay, parseHhMm } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handle(async () => {
    const user = await getCurrentUser();
    if (!user) throw new ApiError("請先登入", 401);
    const id = new URL(req.url).searchParams.get("id");
    if (!id) throw new ApiError("缺少訂單編號", 400);
    const rows = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
    if (!rows.length) throw new ApiError("訂單不存在", 404);
    const order = rows[0];
    if (user.role === "CUSTOMER" && order.userId !== user.id) {
      throw new ApiError("沒有權限查看", 403);
    }
    const cfg = await getSettings();
    const serialized = serializeOrder(order);
    const menu = RESTAURANT_MAP[order.restaurantType as RestaurantKey];
    return ok({
      order: {
        ...serialized,
        items: serialized.items.map((it) => ({
          ...it,
          name: menu?.items.find((m) => m.id === it.itemId)?.name ?? it.itemId,
        })),
      },
      hkClock: hkClock(),
      hkMinutes: hkMinutesOfDay(),
      break2End: cfg.break2_end,
      break2Over: hkMinutesOfDay() >= parseHhMm(cfg.break2_end),
      etaMinutes: cfg.eta_minutes,
    });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const body = await readJson(req);
    const action = String(body.action ?? "");
    const orderId = String(body.orderId ?? "");
    if (!orderId) throw new ApiError("缺少訂單");

    if (action === "pickup") {
      const user = await requireRole("RUNNER", "ADMIN");
      const cfg = await getSettings();
      const eta = await db.transaction((tx) => markPickedUp(tx, orderId, num(cfg.eta_minutes, 10)));
      void user;
      return ok({ ok: true, eta: eta.toISOString() });
    }

    if (action === "sold_out") {
      await requireRole("RUNNER", "ADMIN");
      const reason = String(body.reason ?? "餐廳售罄");
      const res = await db.transaction((tx) => cancelOurFault(tx, orderId, reason));
      return ok({ ok: true, ...res });
    }

    if (action === "octopus_insufficient") {
      await requireRole("RUNNER", "ADMIN");
      const res = await db.transaction((tx) =>
        cancelCustomerFault(tx, orderId, "八達通餘額不足", {
          mode: "FOOD_ONLY",
          banHours: 24,
          banReason: "餐廳拍卡餘額不足，精準停權 24 小時",
        })
      );
      return ok({ ok: true, ...res });
    }

    if (action === "deliver") {
      await requireRole("RUNNER", "ADMIN");
      const rows = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
      if (!rows.length) throw new ApiError("訂單不存在", 404);
      if (rows[0].status !== "PICKED_UP") throw new ApiError("訂單尚未領取");
      await db.update(orders).set({ status: "DELIVERED" }).where(eq(orders.id, orderId));
      return ok({ ok: true });
    }

    if (action === "confirm_payment") {
      await requireRole("ADMIN");
      const runnerId = await db.transaction((tx) => markConfirmed(tx, orderId));
      return ok({ ok: true, runnerId });
    }

    if (action === "collect") {
      await requireRole("ADMIN");
      const method = String(body.method ?? "CASH");
      const rows = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
      if (!rows.length) throw new ApiError("訂單不存在", 404);
      const patch =
        method === "OCTOPUS"
          ? { octopusMemoTagged: true, status: "CONFIRMED" as const }
          : { cashCollected: true, status: "CONFIRMED" as const };
      const runnerId = await db.transaction(async (tx) => {
        const rid = await markConfirmed(tx, orderId).catch(() => rows[0].runnerId);
        await tx.update(orders).set(patch).where(eq(orders.id, orderId));
        return rid;
      });
      return ok({ ok: true, runnerId });
    }

    if (action === "tag_memo") {
      await requireRole("ADMIN", "RUNNER");
      await db
        .update(orders)
        .set({ octopusMemoTagged: true })
        .where(eq(orders.id, orderId));
      return ok({ ok: true });
    }

    if (action === "cancel_late_alipay") {
      await requireRole("ADMIN");
      const res = await db.transaction((tx) =>
        cancelCustomerFault(tx, orderId, "支付寶逾 07:30 轉帳", { mode: "SCHEDULE_REFUND" })
      );
      return ok({ ok: true, ...res });
    }

    if (action === "cancel_overdue") {
      await requireRole("ADMIN");
      const reason = String(body.reason ?? "第二個小息結束前未繳付");
      const res = await db.transaction((tx) =>
        cancelCustomerFault(tx, orderId, reason, { mode: "NONE" })
      );
      return ok({ ok: true, ...res });
    }

    if (action === "cancel_our_fault") {
      await requireRole("ADMIN");
      const reason = String(body.reason ?? "餐廳售罄／我方問題取消");
      const res = await db.transaction((tx) => cancelOurFault(tx, orderId, reason));
      return ok({ ok: true, ...res });
    }

    if (action === "cancel_customer_fault") {
      await requireRole("ADMIN");
      const reason = String(body.reason ?? "顧客責任取消");
      const mode = String(body.mode ?? "NONE") as "NONE" | "FOOD_ONLY" | "FULL";
      const res = await db.transaction((tx) => cancelCustomerFault(tx, orderId, reason, { mode }));
      return ok({ ok: true, ...res });
    }

    if (action === "set_actual_price") {
      await requireRole("ADMIN", "RUNNER");
      const actual = Number(body.actual);
      if (!Number.isFinite(actual) || actual < 0) throw new ApiError("請輸入有效實際金額");
      const res = await db.transaction((tx) => settleActualPrice(tx, orderId, actual));
      return ok({ ok: true, ...res });
    }

    if (action === "refund_now") {
      await requireRole("ADMIN");
      const rows = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
      if (!rows.length) throw new ApiError("訂單不存在", 404);
      const { creditWallet } = await import("@/lib/coupons");
      const amount = Number(rows[0].totalPayable) + Number(rows[0].walletApplied);
      await db.transaction(async (tx) => {
        await creditWallet(tx, rows[0].userId, Math.round(amount * 100) / 100);
        await db
          .update(orders)
          .set({ refundedAt: new Date(), note: `${rows[0].note ?? ""}・已退款 $${amount.toFixed(2)}` })
          .where(eq(orders.id, orderId));
      });
      return ok({ ok: true, amount });
    }

    throw new ApiError(`未知動作：${action}`, 400);
  });
}
