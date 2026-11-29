import Link from "next/link";
import type { SessionUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { userCoupons } from "@/db/schema";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { RESTAURANTS } from "@/lib/menu";
import MenuBoard from "@/components/MenuBoard";
import { humanizeMs, msUntil } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrent();
  const cfg = await getSettings();
  const coupons = user
    ? await db.select().from(userCoupons).where(eq(userCoupons.userId, user.id))
    : [];

  return (
    <div className="space-y-10">
      <Hero user={user} cutoff={cfg.alipay_cutoff} break2={cfg.break2_end} />

      <MenuBoard
        user={user}
        restaurants={RESTAURANTS}
        settings={{
          deliveryFee: cfg.delivery_fee,
          promoDeliveryFee: cfg.promo_delivery_fee,
          platformFee: cfg.platform_fee,
          break2End: cfg.break2_end,
          alipayCutoff: cfg.alipay_cutoff,
          etaMinutes: cfg.eta_minutes,
        }}
        coupons={coupons.map((c) => ({
          id: c.id,
          type: c.couponType,
          amount: Number(c.discountAmount),
          minSpend: Number(c.minSpend),
          restricted: c.restrictedRestaurant,
          status: c.status,
        }))}
      />
    </div>
  );
}

async function getCurrent(): Promise<SessionUser | null> {
  const { getCurrentUser } = await import("@/lib/auth");
  return getCurrentUser();
}

function Hero({
  user,
  cutoff,
  break2,
}: {
  user: SessionUser | null;
  cutoff: string;
  break2: string;
}) {
  const bannedLeft = user?.bannedUntil ? msUntil(user.bannedUntil) : -1;
  const banned = bannedLeft > 0;

  return (
    <section className="relative overflow-hidden border border-ink bg-ink text-paper">
      <img
        src="/images/hero-corridor.jpg"
        alt="正午校園走廊"
        className="absolute inset-0 h-full w-full object-cover object-center opacity-55"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/85 to-ink/25" />
      <div className="relative grid gap-8 p-6 sm:p-10 lg:grid-cols-[1.35fr_1fr]">
        <div>
          <div className="font-mono text-[11px] tracking-[0.36em] text-amber">
            HONG KONG · UTC+8 · 即時購買模式
          </div>
          <h1 className="mt-3 font-display text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl">
            午膳唔使排隊，
            <br />
            <span className="text-chop drop-shadow-[0_2px_0_rgba(242,237,227,0.25)]">
              落單我哋買。
            </span>
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-paper/80 sm:text-base">
            三間指定餐廳・無電話預訂・ {cutoff} 前支付寶截數、第二個小息（{break2}）前 404
            室交收現金／八達通，派送員即場拍卡取餐，領取後即時推送預計送達時間。
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href="#menu"
              className="border border-chop bg-chop px-5 py-2.5 text-sm tracking-[0.16em] hover:bg-chop-dark"
            >
              立即落單
            </a>
            <Link
              href="/orders"
              className="border border-paper/60 px-5 py-2.5 text-sm tracking-[0.16em] hover:bg-paper hover:text-ink"
            >
              追蹤訂單 ETA
            </Link>
          </div>

          {banned && (
            <div className="mt-6 border-2 border-chop bg-chop/20 p-3 text-sm">
              <b className="tracking-[0.2em]">帳戶停權中</b> — {user?.banReason ?? "違反平台規則"}
              ，解鎖倒數{" "}
              <span className="tabular font-mono text-amber">{humanizeMs(bannedLeft)}</span>
              ，期間落單功能已鎖定。
            </div>
          )}
        </div>

        <div className="self-end border border-paper/35 bg-ink/70 p-4 backdrop-blur-sm">
          <div className="font-mono text-[11px] tracking-[0.28em] text-paper/60">會員狀態</div>
          {user ? (
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-paper/70">同學</span>
                <span className="font-medium">
                  {user.name}　{user.className}-{String(user.classNumber).padStart(2, "0")}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-paper/70">會員錢包</span>
                <span className="tabular font-mono text-xl font-bold text-amber">
                  ${user.walletBalance.toFixed(2)}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-paper/70">等級</span>
                <span className={user.isGoldMember ? "text-amber" : "text-paper/70"}>
                  {user.isGoldMember ? "金會員（享八達通免門檻）" : "普通會員"}
                </span>
              </div>
              <Link
                href="/wallet"
                className="mt-2 block border border-amber bg-amber px-3 py-2 text-center text-xs font-bold tracking-[0.18em] text-ink hover:brightness-95"
              >
                一鍵升級金會員・$100 享 $170 獎賞
              </Link>
            </div>
          ) : (
            <div className="mt-3 space-y-3 text-sm text-paper/80">
              <p>免費註冊即可落單，需填寫電郵、密碼、班別及座號。</p>
              <Link
                href="/register"
                className="block border border-paper bg-paper px-3 py-2 text-center text-xs font-bold tracking-[0.18em] text-ink"
              >
                立即註冊
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
