import { eq } from "drizzle-orm";
import { db } from "@/db";
import { classPromoCodes } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { handle, ok } from "@/lib/api";
import { hkDateKey } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handle(async () => {
    const user = await getCurrentUser();
    if (!user) return ok({ valid: false, message: "請先登入" });
    const code = new URL(req.url).searchParams.get("code")?.trim().toUpperCase() ?? "";
    if (!code) return ok({ valid: false, message: "請輸入同班代碼" });
    const rows = await db.select().from(classPromoCodes).where(eq(classPromoCodes.code, code)).limit(1);
    const p = rows[0];
    if (!p) return ok({ valid: false, message: "同班代碼不存在" });
    if (p.className !== user.className) {
      return ok({ valid: false, message: `代碼適用班別 ${p.className}，你屬於 ${user.className}` });
    }
    if (p.validDate !== hkDateKey()) return ok({ valid: false, message: "同班代碼已過期（僅限當日）" });
    return ok({
      valid: true,
      code: p.code,
      message: `驗證成功：${p.className} 同班優惠運費已套用`,
    });
  });
}
