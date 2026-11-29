import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { orders, users } from "@/db/schema";
import { ApiError, getCurrentUser } from "@/lib/auth";
import { handle, ok, readJson, sanitizeProof } from "@/lib/api";
import { createOrder, serializeOrder, type CartLine, type CheckoutInput } from "@/lib/orders";
import type { RestaurantKey } from "@/lib/menu";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handle(async () => {
    const user = await getCurrentUser();
    if (!user) throw new ApiError("請先登入", 401);
    const scope = new URL(req.url).searchParams.get("scope") ?? "mine";

    const rows =
      scope === "all"
        ? await db.select().from(orders).orderBy(desc(orders.createdAt)).limit(300)
        : scope === "runner"
          ? await db
              .select()
              .from(orders)
              .where(eq(orders.runnerId, user.id))
              .orderBy(desc(orders.createdAt))
              .limit(200)
          : await db
              .select()
              .from(orders)
              .where(eq(orders.userId, user.id))
              .orderBy(desc(orders.createdAt))
              .limit(200);

    const userIds = [...new Set(rows.map((r) => r.userId).concat(rows.map((r) => r.runnerId ?? "")))].filter(Boolean);
    const people = userIds.length
      ? await db
          .select({
            id: users.id,
            name: users.name,
            className: users.className,
            classNumber: users.classNumber,
            role: users.role,
          })
          .from(users)
          .where(inArray(users.id, userIds))
      : [];
    const map = new Map(people.map((p) => [p.id, p]));

    return ok({
      orders: rows.map((r) => ({
        ...serializeOrder(r),
        customer: map.get(r.userId) ?? null,
        runner: r.runnerId ? (map.get(r.runnerId) ?? null) : null,
      })),
    });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const user = await getCurrentUser();
    if (!user) throw new ApiError("請先登入", 401);
    const body = await readJson(req);

    const items = Array.isArray(body.items) ? (body.items as CartLine[]) : [];
    const input: CheckoutInput = {
      restaurant: String(body.restaurant ?? "") as RestaurantKey,
      items: items.map((i) => ({
        itemId: String(i.itemId),
        qty: Number(i.qty) || 1,
        note: i.note ? String(i.note) : undefined,
      })),
      paymentMethod: String(body.paymentMethod ?? "CASH") as CheckoutInput["paymentMethod"],
      couponId: body.couponId ? String(body.couponId) : null,
      promoCode: body.promoCode ? String(body.promoCode) : null,
      createPromo: Boolean(body.createPromo),
      useWallet: Boolean(body.useWallet),
      paymentProof: sanitizeProof(body.paymentProof),
    };

    if (!["SIUMEI", "THAI", "TWODISH"].includes(input.restaurant)) {
      throw new ApiError("請選擇餐廳");
    }
    if (input.paymentMethod === "ALIPAY" && !input.paymentProof) {
      throw new ApiError("支付寶訂單必須上載轉帳截圖");
    }

    const created = await createOrder(user, input);
    return ok(created, { status: 201 });
  });
}
