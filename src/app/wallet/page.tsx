"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Btn, Empty, SectionTitle } from "@/components/ui";

type Coupon = {
  id: string;
  type: string;
  amount: number;
  minSpend: number;
  restricted: string | null;
  status: string;
  reason: string | null;
};

const TYPE_LABEL: Record<string, string> = {
  FREE_SIUMEI_25: "免費燒味飯現金券（限燒味飯）",
  FREE_DELIVERY_3: "免運費券",
  CASH_3_MIN30: "滿 $30 減 $3 現金券",
  CASH_5_MIN50: "滿 $50 減 $5 現金券",
  CASH_10_MIN100: "滿 $100 減 $10 現金券",
};

export default function WalletPage() {
  const [data, setData] = useState<{
    user: {
      name: string;
      className: string;
      classNumber: number;
      walletBalance: number;
      isGoldMember: boolean;
      goldExpiresAt: string | null;
      bannedUntil: string | null;
    };
    coupons: Coupon[];
    pack: { count: number; value: number; price: number };
  } | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch("/api/wallet", { cache: "no-store" });
    if (!res.ok) {
      setData(null);
      setMsg("請先登入");
      return;
    }
    setData(await res.json());
  }

  useEffect(() => {
    load();
  }, []);

  async function upgrade() {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "upgrade_gold" }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "開通失敗");
      setMsg(`金會員開通成功，23 張優惠券已入戶，有效期至 ${new Date(d.expiry).toLocaleDateString("zh-HK")}。`);
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "開通失敗");
    } finally {
      setBusy(false);
    }
  }

  if (!data)
    return <Empty>{msg || "讀取中…"} — <Link href="/login" className="underline">前往登入</Link></Empty>;

  const available = data.coupons.filter((c) => c.status === "AVAILABLE");
  const used = data.coupons.filter((c) => c.status !== "AVAILABLE");
  const canUpgrade =
    data.user.walletBalance >= 100 &&
    !(data.user.isGoldMember && data.user.goldExpiresAt && new Date(data.user.goldExpiresAt).getTime() > Date.now());

  return (
    <div className="space-y-8">
      <SectionTitle kicker="WALLET・會員錢包">錢包與金會員</SectionTitle>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="border border-ink bg-ink p-4 text-paper">
          <div className="font-mono text-[11px] tracking-[0.24em] text-paper/60">錢包餘額</div>
          <div className="tabular font-mono text-4xl font-bold text-amber">
            ${data.user.walletBalance.toFixed(2)}
          </div>
          <div className="mt-1 text-[12px] text-paper/70">
            {data.user.name}・{data.user.className}-{String(data.user.classNumber).padStart(2, "0")}
          </div>
        </div>
        <div className="border border-rule bg-slip p-4">
          <div className="font-mono text-[11px] tracking-[0.24em] text-warmgrey">會員等級</div>
          <div className="mt-1 font-display text-xl font-black">
            {data.user.isGoldMember ? "金會員" : "普通會員"}
          </div>
          {data.user.goldExpiresAt && (
            <div className="font-mono text-[12px] text-warmgrey">
              有效期至 {new Date(data.user.goldExpiresAt).toLocaleDateString("zh-HK")}
            </div>
          )}
          <div className="mt-2 text-[12px] text-ink-soft">八達通免門檻・專屬券禮包</div>
        </div>
        <div className="border border-rule bg-slip p-4">
          <div className="font-mono text-[11px] tracking-[0.24em] text-warmgrey">可用優惠券</div>
          <div className="tabular font-mono text-4xl font-bold text-chop">{available.length}</div>
          <div className="text-[12px] text-ink-soft">已用／被沒收 {used.length} 張</div>
        </div>
      </div>

      {msg && (
        <div className="border border-jade bg-jade/10 px-4 py-3 text-sm text-jade">{msg}</div>
      )}

      {/* 升級 */}
      <section className="border-2 border-amber bg-amber/12 p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="font-mono text-[11px] tracking-[0.3em] text-amber">GOLD MEMBER</div>
            <h3 className="font-display text-2xl font-black">一鍵升級金會員・$100 享 $170 獎賞</h3>
            <p className="mt-1 max-w-xl text-sm text-ink-soft">
              有效期 30 日，即時派發 23 張優惠券（總值 $170）：燒味飯券 $25×4、免運費券 $3×10、
              滿 $30 減 $3×5、滿 $50 減 $5×3、滿 $100 減 $10×1；並豁免八達通「錢包滿 $20」門檻。
            </p>
          </div>
          <div className="text-right">
            <div className="tabular font-mono text-3xl font-bold text-amber">$100</div>
            <Btn tone="amber" onClick={upgrade} disabled={busy || !canUpgrade} className="mt-2">
              {busy ? "處理中…" : canUpgrade ? "用錢包餘額開通" : "餘額不足 $100"}
            </Btn>
          </div>
        </div>
        <p className="mt-3 border-t border-dashed border-amber/60 pt-2 text-[12px] text-ink-soft">
          亦可於第二個小息到 404 室以現金／支付寶交收 $100，由管理員後台開通。
        </p>
      </section>

      {/* 券列表 */}
      <section>
        <div className="mb-3 border-b-2 border-ink pb-1 font-mono text-[11px] tracking-[0.3em] text-warmgrey">
          優 惠 券 倉
        </div>
        {available.length === 0 ? (
          <Empty>暫無可用優惠券</Empty>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {available.map((c) => (
              <div
                key={c.id}
                className="flex items-center gap-3 border border-dashed border-chop bg-slip p-3"
              >
                <div className="tabular font-mono text-2xl font-bold text-chop">
                  ${c.amount.toFixed(0)}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{TYPE_LABEL[c.type]}</div>
                  <div className="truncate text-[11px] text-warmgrey">{c.reason ?? "—"}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="border border-rule bg-slip p-4 text-sm">
        <h3 className="mb-2 font-display text-lg font-black">增值方式</h3>
        <ul className="space-y-1 text-ink-soft">
          <li>・404 室現金增值（第二個小息）— 交收後由管理員即時入數</li>
          <li>・支付寶增值 — 備註學號，管理員核數後入數</li>
          <li>・所有訂單退款及餐廳現場減價差額，一律只退入會員錢包</li>
        </ul>
      </section>
    </div>
  );
}
