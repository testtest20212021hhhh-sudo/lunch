"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Empty, PAY_LABEL, RLabel, StatusChip } from "@/components/ui";

type Order = {
  id: string;
  orderNumber: string;
  status: string;
  restaurantType: string;
  paymentMethod: string;
  totalPayable: number;
  itemsSubtotal: number;
  deliveryFee: number;
  platformFee: number;
  platformFeeWaived: boolean;
  walletApplied: number;
  estimatedDeliveryAt: string | null;
  pickedUpAt: string | null;
  cancelReason: string | null;
  note: string | null;
  appliedPromoCode: string | null;
  createdAt: string;
  runner: { id: string; name: string } | null;
  customer: { name: string; className: string; classNumber: number } | null;
  items: { itemId: string; qty: number; note?: string }[];
};

const STATUS_STEP: Record<string, number> = {
  PENDING_PAYMENT: 1,
  CONFIRMED: 2,
  PICKED_UP: 3,
  DELIVERED: 4,
};

export default function MyOrders() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");

  async function load() {
    try {
      const res = await fetch("/api/orders?scope=mine", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "載入失敗");
      setOrders(data.orders);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "載入失敗");
    }
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 6000);
    return () => clearInterval(t);
  }, []);

  if (error) return <Empty>{error}（請先<a className="underline" href="/login">登入</a>）</Empty>;
  if (!orders) return <Empty>讀取訂單中…</Empty>;
  if (!orders.length)
    return (
      <Empty>
        暫無訂單 —{" "}
        <Link href="/" className="underline">
          去落單
        </Link>
      </Empty>
    );

  return (
    <div className="space-y-4">
      {orders.map((o) => {
        const step = STATUS_STEP[o.status] ?? 0;
        const cancelled = o.status.startsWith("CANCELLED");
        return (
          <Link
            key={o.id}
            href={`/orders/${o.id}`}
            className="block border border-rule bg-slip p-4 transition hover:border-ink"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="tabular font-mono text-lg font-bold">{o.orderNumber}</span>
              <StatusChip status={o.status} />
              <span className="ml-auto font-mono text-[11px] text-warmgrey">
                {new Date(o.createdAt).toLocaleString("zh-HK", { hour12: false })}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
              <span className="font-display font-bold">{RLabel[o.restaurantType]}</span>
              <span className="text-warmgrey">{PAY_LABEL[o.paymentMethod]}</span>
              {o.appliedPromoCode && (
                <span className="bg-jade/15 px-1.5 py-0.5 font-mono text-[11px] text-jade">
                  同班 {o.appliedPromoCode}
                </span>
              )}
              {o.platformFeeWaived && (
                <span className="bg-jade px-1.5 py-0.5 font-mono text-[11px] text-paper">
                  手續費全免
                </span>
              )}
              <span className="tabular ml-auto font-mono text-lg font-bold">
                ${o.totalPayable.toFixed(2)}
              </span>
            </div>

            {!cancelled && (
              <div className="mt-3">
                <div className="flex justify-between font-mono text-[10px] tracking-[0.16em] text-warmgrey">
                  <span>待付款</span>
                  <span>已確認</span>
                  <span>已領取</span>
                  <span>已送達</span>
                </div>
                <div className="mt-1 h-1.5 w-full bg-rule">
                  <div
                    className="h-full bg-chop transition-all duration-700"
                    style={{ width: `${(step / 4) * 100}%` }}
                  />
                </div>
                {o.runner && (
                  <div className="mt-2 text-[13px] text-ink-soft">
                    派送員：<b>{o.runner.name}</b>
                    {o.estimatedDeliveryAt && (
                      <>
                        ・預計送達{" "}
                        <b className="tabular font-mono text-chop">
                          {new Date(o.estimatedDeliveryAt).toLocaleTimeString("zh-HK", {
                            hour: "2-digit",
                            minute: "2-digit",
                            hour12: false,
                          })}
                        </b>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {cancelled && (
              <div className="mt-2 border-l-2 border-chop pl-2 text-[13px] text-chop">
                {o.cancelReason}
                {o.note && <div className="text-warmgrey">{o.note}</div>}
              </div>
            )}
          </Link>
        );
      })}
    </div>
  );
}
