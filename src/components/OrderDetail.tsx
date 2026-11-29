"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MoneyRow, PAY_LABEL, RLabel, StatusChip } from "@/components/ui";

type Order = {
  id: string;
  orderNumber: string;
  status: string;
  restaurantType: string;
  paymentMethod: string;
  itemsSubtotal: number;
  actualStorePrice: number | null;
  deliveryFee: number;
  platformFee: number;
  platformFeeWaived: boolean;
  walletApplied: number;
  totalPayable: number;
  appliedPromoCode: string | null;
  paymentProofUrl: string | null;
  octopusMemoTagged: boolean;
  cashCollected: boolean;
  cancelReason: string | null;
  note: string | null;
  refundDueAt: string | null;
  pickedUpAt: string | null;
  estimatedDeliveryAt: string | null;
  createdAt: string;
  runner: { id: string; name: string } | null;
  customer: { name: string; className: string; classNumber: number } | null;
  items: { itemId: string; qty: number; note?: string; name?: string }[];
};

const STEPS = ["待付款/待核數", "已確認・已派單", "已領取・送達中", "已送達"];

export default function OrderDetail({ id, isNew }: { id: string; isNew: boolean }) {
  const [data, setData] = useState<{ order: Order; break2Over: boolean; break2End: string; etaMinutes: string } | null>(null);
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState("");

  async function load() {
    try {
      const res = await fetch(`/api/order?id=${id}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "載入失敗");
      setData(json);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "載入失敗");
    }
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    const c = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(t);
      clearInterval(c);
    };
  }, [id]);

  if (error)
    return (
      <div className="border border-chop bg-chop/10 p-4 text-sm text-chop">
        {error} — <Link href="/orders" className="underline">返回訂單列表</Link>
      </div>
    );
  if (!data) return <div className="border border-rule bg-slip p-6 font-mono text-sm">讀取訂單中…</div>;

  const o = data.order;
  const step =
    o.status === "PENDING_PAYMENT"
      ? 1
      : o.status === "CONFIRMED"
        ? 2
        : o.status === "PICKED_UP"
          ? 3
          : o.status === "DELIVERED"
            ? 4
            : 0;
  const cancelled = o.status.startsWith("CANCELLED");
  const etaLeft = o.estimatedDeliveryAt ? new Date(o.estimatedDeliveryAt).getTime() - now : -1;

  return (
    <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl font-black tracking-tight">
            訂單 <span className="tabular font-mono text-chop">{o.orderNumber}</span>
          </h1>
          <StatusChip status={o.status} />
          <span className="ml-auto font-mono text-[11px] text-warmgrey">
            {new Date(o.createdAt).toLocaleString("zh-HK", { hour12: false })} HKT
          </span>
        </div>

        {/* 狀態軌 */}
        {!cancelled && (
          <div className="border border-rule bg-slip p-4">
            <div className="flex justify-between font-mono text-[10px] tracking-[0.14em] text-warmgrey">
              {STEPS.map((s) => (
                <span key={s}>{s}</span>
              ))}
            </div>
            <div className="mt-2 h-2 w-full bg-rule">
              <div
                className="h-full bg-chop transition-all duration-700"
                style={{ width: `${(step / 4) * 100}%` }}
              />
            </div>

            {o.pickedUpAt && (
              <div className="mt-4 flex items-end gap-4">
                <div>
                  <div className="font-mono text-[11px] tracking-[0.2em] text-warmgrey">
                    預計送達 ETA
                  </div>
                  <div className="tabular font-mono text-4xl font-bold text-chop">
                    {new Date(o.estimatedDeliveryAt ?? o.pickedUpAt).toLocaleTimeString("zh-HK", {
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: false,
                    })}
                  </div>
                </div>
                <div className="pb-1">
                  <div className="font-mono text-[11px] tracking-[0.2em] text-warmgrey">倒數</div>
                  <div className="tabular font-mono text-2xl font-bold">
                    {etaLeft > 0
                      ? `${String(Math.floor(etaLeft / 60000)).padStart(2, "0")}:${String(
                          Math.floor((etaLeft % 60000) / 1000)
                        ).padStart(2, "0")}`
                      : "即將送達"}
                  </div>
                </div>
                <span className="live-dot mb-2 ml-auto h-2.5 w-2.5 rounded-full bg-jade" />
              </div>
            )}

            <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
              <div className="border border-dashed border-rule p-2">
                <div className="font-mono text-[10px] tracking-[0.2em] text-warmgrey">派送員</div>
                <b>{o.runner ? o.runner.name : "待指派（確認付款後隨機派單）"}</b>
              </div>
              <div className="border border-dashed border-rule p-2">
                <div className="font-mono text-[10px] tracking-[0.2em] text-warmgrey">餐廳</div>
                <b>{RLabel[o.restaurantType]}</b>
              </div>
            </div>
          </div>
        )}

        {cancelled && (
          <div className="border-2 border-chop bg-chop/10 p-4 text-sm">
            <b className="tracking-[0.16em]">{o.cancelReason}</b>
            {o.note && <p className="mt-1 text-ink-soft">{o.note}</p>}
            {o.refundDueAt && (
              <p className="mt-1 font-mono text-[12px] text-chop">
                排程退款：{new Date(o.refundDueAt).toLocaleString("zh-HK", { hour12: false })}
              </p>
            )}
          </div>
        )}

        {/* 交收指示 */}
        {!cancelled && (
          <div className="border border-ink bg-ink p-4 text-paper">
            <div className="font-mono text-[11px] tracking-[0.28em] text-amber">交收指示</div>
            {o.paymentMethod === "ALIPAY" && (
              <div className="mt-2 space-y-1 text-sm">
                <p>・轉帳備註必須填寫訂單編號 <b className="font-mono text-amber">{o.orderNumber}</b></p>
                <p>・截圖已上載：{o.paymentProofUrl ? "✓ 已收到" : "✗ 未收到"}</p>
                <p>・管理員 {data.break2End} 前核數；逾 07:30 之轉帳將自動取消並於 16:30 退還。</p>
              </div>
            )}
            {o.paymentMethod === "CASH" && (
              <div className="mt-2 space-y-1 text-sm">
                <p>・請於第二個小息（{data.break2End}）前到 <b className="text-amber">404 室</b>繳付現金。</p>
                <p>・收款狀態：{o.cashCollected ? "✓ 已收款" : "✗ 未標記已收款"}</p>
                {data.break2Over && !o.cashCollected && (
                  <p className="text-chop">・第二個小息已結束，本單將被批量取消。</p>
                )}
              </div>
            )}
            {o.paymentMethod === "OCTOPUS" && (
              <div className="mt-2 space-y-1 text-sm">
                <p>・請將實體八達通交到 <b className="text-amber">404 室</b>，Memo 紙編號：</p>
                <p className="tabular font-mono text-2xl font-bold text-amber">{o.orderNumber}</p>
                <p>・收卡狀態：{o.octopusMemoTagged ? "✓ 已收卡並貼 Memo 紙" : "✗ 未收卡"}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 收據 */}
      <div className="relative lg:sticky lg:top-28 lg:self-start">
        <div className="perforated p-[7px]">
          <div className="slip relative px-5 py-6">
            {isNew && (
              <div className="pointer-events-none absolute right-3 top-6 z-10">
                <div className="stamp border-[3px] border-chop px-3 py-1.5 text-center text-chop opacity-90">
                  <div className="font-display text-2xl font-black leading-none tracking-[0.1em]">
                    已受理
                  </div>
                  <div className="font-mono text-[9px] tracking-[0.2em]">
                    {new Date().toLocaleDateString("zh-HK")}
                  </div>
                </div>
              </div>
            )}

            <div className="text-center">
              <div className="font-display text-xl font-black tracking-[0.2em]">堅樂快送</div>
              <div className="tabular font-mono text-[11px] tracking-[0.2em] text-warmgrey">
                {o.orderNumber} ・ {RLabel[o.restaurantType]}
              </div>
            </div>
            <div className="my-3 border-t border-dashed border-warmgrey/60" />

            <ul className="text-sm">
              {o.items.map((it) => (
                <li key={it.itemId + (it.note ?? "")} className="flex items-baseline py-1">
                  <span>
                    {it.name ?? it.itemId}
                    <span className="ml-1 font-mono text-xs text-warmgrey">×{it.qty}</span>
                  </span>
                  <span className="leader" />
                  {it.note && (
                    <span className="mr-2 max-w-[160px] truncate text-[11px] text-chop">
                      {it.note}
                    </span>
                  )}
                </li>
              ))}
            </ul>

            <div className="my-2 border-t border-dashed border-warmgrey/60" />
            <MoneyRow label="餐點小計" value={`$${o.itemsSubtotal.toFixed(2)}`} />
            <MoneyRow label="運費" value={`$${o.deliveryFee.toFixed(2)}`} tone={o.deliveryFee === 0 ? "green" : "normal"} />
            <MoneyRow
              label="平台手續費"
              value={o.platformFeeWaived ? "$0.00" : `$${o.platformFee.toFixed(2)}`}
              strike={o.platformFeeWaived ? "1.00" : undefined}
              tone={o.platformFeeWaived ? "green" : "normal"}
              hint={o.platformFeeWaived ? "系統幸運全免" : undefined}
            />
            {o.walletApplied > 0 && (
              <MoneyRow label="錢包抵扣" value={`-$${o.walletApplied.toFixed(2)}`} tone="green" />
            )}
            <div className="mt-1 flex items-baseline justify-between border-t-2 border-ink pt-2">
              <span className="font-display text-lg font-black">已付</span>
              <span className="tabular font-mono text-3xl font-bold text-chop">
                ${o.totalPayable.toFixed(2)}
              </span>
            </div>

            <div className="mt-3 font-mono text-[11px] leading-5 text-warmgrey">
              <div>付款方式：{PAY_LABEL[o.paymentMethod]}</div>
              {o.appliedPromoCode && <div>同班代碼：{o.appliedPromoCode}</div>}
              {o.actualStorePrice !== null && <div>現場實收：${o.actualStorePrice.toFixed(2)}</div>}
              <div>時區 Asia/Hong_Kong (UTC+8)</div>
            </div>

            {o.paymentProofUrl && (
              <img
                src={o.paymentProofUrl}
                alt="支付寶截圖"
                className="mt-3 max-h-56 w-full border border-rule object-contain"
              />
            )}
          </div>
        </div>

        <div className="mt-3 flex gap-2">
          <Link
            href="/orders"
            className="flex-1 border border-ink px-4 py-2 text-center text-sm hover:bg-ink hover:text-paper"
          >
            ← 全部訂單
          </Link>
          <Link
            href="/"
            className="flex-1 border border-rule px-4 py-2 text-center text-sm hover:border-ink"
          >
            再落一單
          </Link>
        </div>
      </div>
    </div>
  );
}
