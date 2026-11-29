import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, userCoupons } from "@/db/schema";
import { hashPassword, setSessionCookie, verifyPassword, getCurrentUser, ApiError, clearSessionCookie } from "@/lib/auth";
import { handle, ok, readJson } from "@/lib/api";

export async function GET() {
  return handle(async () => {
    const user = await getCurrentUser();
    if (!user) return ok({ user: null });
    const coupons = await db
      .select()
      .from(userCoupons)
      .where(eq(userCoupons.userId, user.id));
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
      })),
    });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const body = await readJson(req);
    const mode = String(body.mode ?? "");

    if (mode === "logout") {
      await clearSessionCookie();
      return ok({ ok: true });
    }

    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (mode === "login") {
      if (!email || !password) throw new ApiError("請填寫電郵及密碼");
      const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (!rows.length || !verifyPassword(password, rows[0].passwordHash)) {
        throw new ApiError("電郵或密碼不正確", 401);
      }
      await setSessionCookie(rows[0].id);
      return ok({ ok: true, role: rows[0].role });
    }

    if (mode === "register") {
      const name = String(body.name ?? "").trim();
      const className = String(body.className ?? "").trim().toUpperCase();
      const classNumber = Number(body.classNumber);
      if (!email || !password) throw new ApiError("請填寫電郵及密碼");
      if (password.length < 6) throw new ApiError("密碼至少 6 位");
      if (!name || !className || !Number.isInteger(classNumber) || classNumber < 1) {
        throw new ApiError("請填寫姓名、班別及座號");
      }
      const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
      if (existing.length) throw new ApiError("此電郵已註冊");
      const id = crypto.randomUUID();
      await db.insert(users).values({
        id,
        email,
        passwordHash: hashPassword(password),
        name,
        className,
        classNumber,
        role: "CUSTOMER",
      });
      await setSessionCookie(id);
      return ok({ ok: true, role: "CUSTOMER" });
    }

    throw new ApiError("未知操作", 400);
  });
}
