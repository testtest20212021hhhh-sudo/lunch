"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Restaurant } from "@/lib/menu";
import { clearStoredCart, loadCart, onCartChange, type StoredCart } from "@/lib/cart";
import { Btn, inputCls, MoneyRow, PAY_LABEL, RLabel } from "@/components/ui";

type Coupon = {
  id: string;
  type: string;
  amount: number;
  minSpend: number;
  restricted: string | null;
  status: string;
};

type Props = {
  user: {
    id: string;
    name: string;
    className: string;
    classNumber: number;
    walletBalance: number;
    isGoldMember: boolean;
    bannedUntil: Date | null;
  };
  restaurants: Restaurant[];
  coupons: Coupon[];
  settings: {
    deliveryFee: string;
    promoDeliveryFee: string;
    platformFee: string;
    platformWaiveRate: string;
    alipayCutoff: string;
    break2End: string;
    etaMinutes: string;
  };
  alipayOpen: boolean;
};

export default function Checkout({
  user,
  restaurants,
  coupons,
  settings,
  alipayOpen,
}: Props) {
  const router = useRouter();
  const [cart, setCart] = useState<StoredCart | null>(null);
  const [method, setMethod] = useState<"ALIPAY" | "CASH" | "OCTOPUS">("CASH");
  const [couponId, setCouponId] = useState("");
  const [useWallet, setUseWallet] = useState(false);
  const [promoMode, setPromoMode] = useState<"none" | "create" | "input">("none");
  const [promoInput, setPromoInput] = useState("");
  const [promoResult, setPromoResult] = useState<{ valid: boolean; message: string } | null>(null);
  const [proof, setProof] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setCart(loadCart());
    return onCartChange((c) => setCart(c));
  }, []);

  const restaurant = restaurants.find((r) => r.key === cart?.restaurant);
  const lines = (cart?.lines ?? []).map((l) => {
    const item = restaurant?.items.find((i) => i.id === l.itemId);
    return { ...l, name: item?.name ?? l.itemId, price: item?.price ?? 0, mode: item?.mode };
  });

  const subtotal = useMemo(
    () => lines.reduce((s, l) => s + l.price * l.qty, 0),
    [lines]
  );

  const eligible = coupons.filter(
    (c) =>
      c.status === "AVAILABLE" &&
      (!c.restricted || c.restricted === cart?.restaurant) &&
      subtotal >= c.minSpend
  );
  const selectedCoupon = eligible.find((c) => c.id === couponId) ?? null;

  const cashDiscount =
    selectedCoupon && selectedCoupon.type !== "FREE_DELIVERY_3"
      ? Math.min(selectedCoupon.amount, subtotal)
      : 0;
  const deliveryWaived = selectedCoupon?.type === "FREE_DELIVERY_3";
  const promoOk = promoMode === "input" && promoResult?.valid;
  const delivery = deliveryWaived
    ? 0
    : promoOk
      ? Number(settings.promoDeliveryFee)
      : Number(settings.deliveryFee);

  const baseFee = Number(settings.platformFee);
  const beforeWallet = Math.max(0, subtotal - cashDiscount + delivery + baseFee);
  const walletApplied = useWallet ? Math.min(user.walletBalance, beforeWallet) : 0;
  const estimate = Math.max(0, beforeWallet - walletApplied);

  const banned = Boolean(user.bannedUntil && new Date(user.bannedUntil).getTime() > Date.now());
  const octopusOk = user.walletBalance >= 20 || user.isGoldMember;
  const octopusLocked = !octopusOk;
  const alipayLocked = !alipayOpen;

  useEffect(() => {
    if (method === "ALIPAY" && alipayLocked) setMethod("CASH");
    if (method === "OCTOPUS" && octopusLocked) setMethod("CASH");
  }, [method, alipayLocked, octopusLocked]);

  async function validatePromo() {
    setPromoResult({ valid: false, message: "驗證中…" });
    try {
      const res = await fetch(`/api/promo?code=${encodeURIComponent(promoInput)}`);
      const data = await res.json();
      setPromoResult({ valid: Boolean(data.valid), message: data.message ?? "驗證失敗" });
    } catch {
      setPromoResult({ valid: false, message: "驗證失敗，請再試" });
    }
  }

  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      setError("截圖上限 1.5MB，請壓縮後再上載");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setProof(String(reader.result));
    reader.readAsDataURL(file);
  }

  async function submit() {
    setError("");
    if (!cart || !lines.length) {
      setError("餐車是空的");
      return;
    }
    if (banned) {
      setError("帳戶停權中，禁止落單");
      return;
    }
    if (method === "ALIPAY" && !proof) {
      setError("支付寶必須上載轉帳截圖（07:30 前）");
      return;
    }
    if (method === "OCTOPUS" && octopusLocked) {
      setError("需錢包餘額滿 $20 或升級金會員方可使用八達通");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurant: cart.restaurant,
          items: lines.map((l) => ({ itemId: l.itemId, qty: l.qty, note: l.note })),
          paymentMethod: method,
          couponId: couponId || null,
          promoCode: promoOk ? promoInput.trim().toUpperCase() : null,
          createPromo: promoMode === "create",
          useWallet,
          paymentProof: method === "ALIPAY" ? proof : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "落單失敗");
      clearStoredCart();
      router.push(`/orders/${data.id}?new=1`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "落單失敗");
      setBusy(false);
    }
  }

  if (!cart || !lines.length) {
    return (
      <div className="mx-auto max-w-lg border border-dashed border-warmgrey bg-slip px-6 py-14 text-center">
        <h1 className="font-display text-2xl font-black">餐車是空的</h1>
        <p className="mt-2 text-sm text-warmgrey">先回餐單揀返啲嘢食先。</p>
        <Link href="/" className="mt-5 inline-block border border-ink px-5 py-2 text-sm hover:bg-ink hover:text-paper">
          返回餐單
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
      <div className="space-y-5">
        <div>
          <div className="font-mono text-[11px] tracking-[0.34em] text-chop">CHECKOUT・結帳</div>
          <h1 className="font-display text-3xl font-black tracking-tight">
            {restaurant?.name}・確認訂單
          </h1>
          <p className="mt-1 text-sm text-warmgrey">
            下單後由系統隨機指派當值派送員，現場即時購買。
          </p>
        </div>

        {banned && (
          <div className="border-2 border-chop bg-chop/12 p-3 text-sm">
            帳戶停權中，落單功能已鎖定。
          </div>
        )}
        {error && (
          <div className="border border-chop bg-chop/12 px-3 py-2 text-sm text-chop">{error}</div>
        )}

        {/* 餐點 */}
        <section className="border border-rule bg-slip p-4">
          <h2 className="mb-2 font-mono text-[11px] tracking-[0.28em] text-warmgrey">餐 點</h2>
          <ul className="divide-y divide-dashed divide-rule">
            {lines.map((l) => (
              <li key={l.itemId + (l.note ?? "")} className="py-2.5 text-sm">
                <div className="flex items-baseline">
                  <span>
                    {l.name}
                    {l.mode === "SPECIFIED" && (
                      <b className="ml-2 bg-chop px-1.5 py-0.5 font-mono text-[10px] text-paper">
                        指定 $31
                      </b>
                    )}
                    {l.mode === "RANDOM" && (
                      <b className="ml-2 bg-ink px-1.5 py-0.5 font-mono text-[10px] text-paper">
                        隨機 $28
                      </b>
                    )}
                    <span className="ml-2 font-mono text-xs text-warmgrey">×{l.qty}</span>
                  </span>
                  <span className="leader" />
                  <span className="tabular font-mono">${(l.price * l.qty).toFixed(2)}</span>
                </div>
                {l.note && (
                  <div className="mt-1 border-l-2 border-chop pl-2 text-[12px] text-ink-soft">
                    指定餸菜：{l.note}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>

        {/* 同班優惠 */}
        <section className="border border-rule bg-slip p-4">
          <h2 className="mb-2 font-mono text-[11px] tracking-[0.28em] text-warmgrey">同 班 優 惠</h2>
          <div className="space-y-2 text-sm">
            {(
              [
                ["none", "不使用同班優惠"],
                ["create", `發起同班優惠並生成代碼（本單運費 ${settings.deliveryFee} → ${settings.promoDeliveryFee}）`],
                ["input", "輸入同學分享之同班代碼"],
              ] as const
            ).map(([v, label]) => (
              <label key={v} className="flex cursor-pointer items-start gap-2">
                <input
                  type="radio"
                  name="promo"
                  checked={promoMode === v}
                  onChange={() => setPromoMode(v)}
                  className="mt-1"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
          {promoMode === "create" && (
            <p className="mt-2 border border-dashed border-jade bg-jade/8 p-2 text-[12px] text-jade">
              落單後會生成形如 {user.className}-8821 之專屬代碼，同班同學今日落單輸入即可享優惠運費。
            </p>
          )}
          {promoMode === "input" && (
            <div className="mt-2 flex gap-2">
              <input
                className={inputCls}
                placeholder={`${user.className}-8821`}
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
              />
              <Btn tone="ghost" onClick={validatePromo}>
                驗證
              </Btn>
            </div>
          )}
          {promoMode === "input" && promoResult && (
            <p className={`mt-2 text-[12px] ${promoResult.valid ? "text-jade" : "text-chop"}`}>
              {promoResult.message}
            </p>
          )}
        </section>

        {/* 優惠券 */}
        <section className="border border-rule bg-slip p-4">
          <h2 className="mb-2 font-mono text-[11px] tracking-[0.28em] text-warmgrey">優 惠 券</h2>
          {eligible.length === 0 ? (
            <p className="text-sm text-warmgrey">
              本單沒有符合條件的優惠券（燒味飯券只限燒味飯店；門檻未達）。
            </p>
          ) : (
            <select
              className={inputCls}
              value={couponId}
              onChange={(e) => setCouponId(e.target.value)}
            >
              <option value="">不使用優惠券</option>
              {eligible.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.type === "FREE_SIUMEI_25"
                    ? "免費燒味飯現金券 $25"
                    : c.type === "FREE_DELIVERY_3"
                      ? "免運費券 $3"
                      : `滿 $${c.minSpend} 減 $${c.amount}`}
                </option>
              ))}
            </select>
          )}
        </section>

        {/* 付款方式 */}
        <section className="border border-rule bg-slip p-4">
          <h2 className="mb-2 font-mono text-[11px] tracking-[0.28em] text-warmgrey">付 款 方 式</h2>
          <div className="grid gap-2 sm:grid-cols-3">
            <PayCard
              title={PAY_LABEL.ALIPAY}
              desc={`須於 ${settings.alipayCutoff} 前轉帳＋上載截圖`}
              locked={alipayLocked}
              lockMsg={`已過 ${settings.alipayCutoff} 截數`}
              active={method === "ALIPAY"}
              onClick={() => setMethod("ALIPAY")}
            />
            <PayCard
              title={PAY_LABEL.CASH}
              desc={`第二個小息（${settings.break2End}）前到 404 室繳付`}
              active={method === "CASH"}
              onClick={() => setMethod("CASH")}
            />
            <PayCard
              title={PAY_LABEL.OCTOPUS}
              desc="須交實體八達通到 404 室貼 Memo 紙"
              locked={octopusLocked}
              lockMsg="需錢包餘額滿 $20 或升級金會員"
              active={method === "OCTOPUS"}
              onClick={() => setMethod("OCTOPUS")}
            />
          </div>

          {method === "ALIPAY" && (
            <div className="mt-3 border border-dashed border-rule p-3 text-sm">
              <p className="text-ink-soft">
                轉帳備註請填寫訂單編號（下單後顯示），截圖上限 1.5MB。
              </p>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={onPickFile}
                className="mt-2 block w-full text-xs"
              />
              {proof && (
                <img src={proof} alt="付款截圖預覽" className="mt-2 max-h-40 border border-rule" />
              )}
            </div>
          )}

          {(method === "CASH" || method === "OCTOPUS") && (
            <p className="mt-3 border border-dashed border-rule p-3 text-[13px] text-ink-soft">
              {method === "CASH"
                ? `落單後請於 ${settings.break2End} 前親臨 404 室繳付現金；逾時未標記「已收款」訂單自動取消。`
                : "落單後請於第二個小息前將實體八達通交到 404 室，工作人員會以 Memo 紙寫上訂單編號貼於卡面。"}
            </p>
          )}
        </section>

        {/* 錢包 */}
        <section className="flex items-start gap-3 border border-rule bg-slip p-4 text-sm">
          <input
            type="checkbox"
            id="usewallet"
            checked={useWallet}
            onChange={(e) => setUseWallet(e.target.checked)}
            className="mt-1"
          />
          <label htmlFor="usewallet">
            <b>使用會員錢包抵扣</b>（餘額 ${user.walletBalance.toFixed(2)}
            {user.isGoldMember ? "・金會員" : ""}）
            <span className="block text-warmgrey">
              錢包抵扣後之餘額才以所選付款方式結算；退款與現場減價一律退回錢包。
            </span>
          </label>
        </section>
      </div>

      {/* 收據 */}
      <div className="lg:sticky lg:top-28 lg:self-start">
        <div className="perforated p-[7px]">
          <div className="slip px-5 py-6">
            <div className="text-center">
              <div className="font-display text-xl font-black tracking-[0.2em]">堅樂快送</div>
              <div className="font-mono text-[10px] tracking-[0.3em] text-warmgrey">
                ORDER SLIP・{restaurant?.name}
              </div>
            </div>
            <div className="my-3 border-t border-dashed border-warmgrey/60" />

            <MoneyRow label="餐點原價小計" value={`$${subtotal.toFixed(2)}`} />
            {cashDiscount > 0 && (
              <MoneyRow
                label={`優惠券折抵・${selectedCoupon?.type === "FREE_SIUMEI_25" ? "燒味飯券" : "現金券"}`}
                value={`-$${cashDiscount.toFixed(2)}`}
                tone="green"
              />
            )}
            <MoneyRow
              label={`基本運費${deliveryWaived ? "（免運券）" : promoOk ? "（同班優惠）" : ""}`}
              value={`$${delivery.toFixed(2)}`}
              strike={delivery < Number(settings.deliveryFee) ? settings.deliveryFee : undefined}
              tone={delivery === 0 ? "green" : "normal"}
              hint={delivery === 0 ? "已抵銷" : undefined}
            />
            <MoneyRow
              label={
                <>
                  平台手續費
                  <span className="ml-1 font-mono text-[10px] text-warmgrey">
                    {settings.platformWaiveRate}% 機率全免
                  </span>
                </>
              }
              value={`$${baseFee.toFixed(2)}`}
              tone="muted"
              hint="落單時判定"
            />

            <div className="my-2 border-t border-dashed border-warmgrey/60" />
            {useWallet && walletApplied > 0 && (
              <MoneyRow
                label="會員錢包抵扣"
                value={`-$${walletApplied.toFixed(2)}`}
                tone="green"
              />
            )}
            <div className="mt-1 flex items-baseline justify-between border-t-2 border-ink pt-2">
              <span className="font-display text-lg font-black">應付總額</span>
              <span className="tabular font-mono text-3xl font-bold text-chop">
                ${estimate.toFixed(2)}
              </span>
            </div>
            <p className="mt-1 text-right font-mono text-[11px] text-warmgrey">
              另加平台手續費（90% 機率系統豁免，下單即知）
            </p>

            <div className="mt-4 space-y-1 border-t border-dashed border-warmgrey/60 pt-3 font-mono text-[11px] text-warmgrey">
              <div>付款：{PAY_LABEL[method]}</div>
              <div>ETA：取餐後 +{settings.etaMinutes} 分鐘</div>
              <div>時區：Asia/Hong_Kong (UTC+8)</div>
            </div>

            <button
              onClick={submit}
              disabled={busy || banned}
              className="mt-4 w-full border border-chop bg-chop px-4 py-3 font-display text-lg font-black tracking-[0.18em] text-paper transition hover:bg-chop-dark disabled:opacity-40"
            >
              {busy ? "處理中…" : "確 落 單"}
            </button>
            {promoMode === "create" && (
              <p className="mt-2 text-center text-[11px] text-warmgrey">
                本單將生成 {user.className}-XXXX 同班代碼
              </p>
            )}
          </div>
        </div>
        <Link
          href="/"
          className="mt-3 block text-center font-mono text-[11px] tracking-[0.2em] text-warmgrey hover:text-ink"
        >
          ← 繼續加餐點
        </Link>
      </div>
    </div>
  );
}

function PayCard({
  title,
  desc,
  active,
  locked,
  lockMsg,
  onClick,
}: {
  title: string;
  desc: string;
  active: boolean;
  locked?: boolean;
  lockMsg?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={() => !locked && onClick()}
      disabled={locked}
      className={`border p-3 text-left transition ${
        locked
          ? "cursor-not-allowed border-rule bg-warmgrey/12 text-warmgrey"
          : active
            ? "border-chop bg-chop/10 ring-1 ring-chop"
            : "border-rule bg-paper hover:border-ink"
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="font-display text-base font-black">{title}</span>
        {locked ? (
          <span className="font-mono text-[10px]">鎖定</span>
        ) : (
          <span className={`h-3 w-3 rounded-full border ${active ? "border-chop bg-chop" : "border-warmgrey"}`} />
        )}
      </div>
      <div className="mt-1 text-[11px] leading-tight">{locked ? lockMsg : desc}</div>
    </button>
  );
}

export { RLabel };
