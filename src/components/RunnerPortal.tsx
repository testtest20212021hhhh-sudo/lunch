"use client";

import { useCallback, useEffect, useState } from "react";
import { Btn, Empty, PAY_LABEL, RLabel, StatusChip } from "@/components/ui";

type RunnerOrder = {
  id: string;
  orderNumber: string;
  status: string;
  restaurantType: string;
  paymentMethod: string;
  itemsSubtotal: number;
  octopusMemoTagged: boolean;
  totalPayable: number;
  note: string | null;
  cancelReason: string | null;
  estimatedDeliveryAt: string | null;
  createdAt: string;
  items: { itemId: string; qty: number; note?: string; name?: string }[];
  customer: { name: string; className: string; classNumber: number } | null;
};

export default function RunnerPortal({ isActive }: { isActive: boolean }) {
  const [orders, setOrders] = useState<RunnerOrder[] | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [prices, setPrices] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/orders?scope=runner", { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "載入失敗");
      setOrders(d.orders);
      setErr("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "載入失敗");
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 6000);
    return () => clearInterval(t);
  }, [load]);

  async function act(orderId: string, action: string, extra: Record<string, unknown> = {}, okMsg = "已完成") {
    if (
      action === "octopus_insufficient" &&
      !confirm("確認八達通餘額不足？將取消訂單、不退運費／手續費、沒收隨機一張優惠券並停權該顧客 24 小時。")
    )
      return;
    if (action === "sold_out" && !confirm("確認餐廳售罄？全額退回顧客錢包並雙倍退券。")) return;
    setBusy(orderId + action);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, action, ...extra }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "操作失敗");
      setMsg(okMsg + (d.bannedUntil ? `・停權至 ${new Date(d.bannedUntil).toLocaleString("zh-HK", { hour12: false })}` : ""));
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "操作失敗");
    } finally {
      setBusy("");
    }
  }

  if (err && !orders) return <div className="border border-chop bg-chop/10 p-4 text-chop">{err}</div>;
  if (!orders) return <div className="border border-rule bg-slip p-6 font-mono text-sm">讀取採購清單…</div>;

  const todo = orders.filter((o) => o.status === "CONFIRMED");
  const picked = orders.filter((o) => o.status === "PICKED_UP");
  const done = orders.filter((o) => o.status === "DELIVERED" || o.status.startsWith("CANCELLED"));

  if (!orders.length)
    return (
      <div className="space-y-4">
        {!isActive && (
          <div className="border border-amber bg-amber/15 px-4 py-3 text-sm">
            你目前不是今日當值派送員 — 請聯絡管理員於後台啟用「當值」，訂單才會隨機指派給你。
          </div>
        )}
        <Empty>目前沒有指派給你的訂單</Empty>
      </div>
    );

  const groups = ["SIUMEI", "THAI", "TWODISH"] as const;

  return (
    <div className="space-y-6">
      {!isActive && (
        <div className="border border-amber bg-amber/15 px-4 py-3 text-sm">
          你目前不是今日當值派送員（歷史單仍顯示）。
        </div>
      )}
      {msg && <div className="border border-jade bg-jade/10 px-3 py-2 text-sm text-jade">{msg}</div>}
      {err && <div className="border border-chop bg-chop/10 px-3 py-2 text-sm text-chop">{err}</div>}

      <div className="flex gap-4 border-b-2 border-ink pb-1 font-mono text-[12px] tracking-[0.18em]">
        <span>待採購 <b className="text-chop">{todo.length}</b></span>
        <span>送達中 <b>{picked.length}</b></span>
        <span>已完成／取消 <b className="text-warmgrey">{done.length}</b></span>
        <span className="ml-auto text-warmgrey">每 6 秒自動更新</span>
      </div>

      {groups.map((g) => {
        const list = todo.filter((o) => o.restaurantType === g);
        if (!list.length) return null;
        return (
          <section key={g}>
            <div className="mb-2 flex items-center gap-3">
              <h2 className="font-display text-xl font-black">{RLabel[g]}</h2>
              <span className="font-mono text-[11px] tracking-[0.2em] text-warmgrey">
                {list.length} 單・現場即買
              </span>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {list.map((o) => (
                <article key={o.id} className="border border-rule bg-slip p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="tabular font-mono text-xl font-bold">{o.orderNumber}</span>
                    <StatusChip status={o.status} />
                    <span className="ml-auto text-sm">
                      {o.customer?.className}
                      {o.customer?.classNumber}・{o.customer?.name}
                    </span>
                  </div>

                  {o.paymentMethod === "OCTOPUS" && (
                    <div className="mt-2 flex items-center justify-between border-2 border-chop bg-chop/10 px-2 py-1.5">
                      <span className="text-[12px] font-bold text-chop">Memo 紙編號（收卡後貼卡面）</span>
                      <span className="tabular font-mono text-lg font-bold text-chop">
                        {o.orderNumber}
                      </span>
                    </div>
                  )}

                  <ul className="mt-2 divide-y divide-dashed divide-rule text-sm">
                    {o.items.map((it) => (
                      <li key={it.itemId + (it.note ?? "")} className="py-1.5">
                        <div className="flex items-baseline">
                          <span className="font-medium">{it.name ?? it.itemId}</span>
                          <span className="ml-2 font-mono text-xs text-warmgrey">×{it.qty}</span>
                          <span className="leader" />
                          <span className="font-mono text-xs">
                            {it.itemId === "td-random"
                              ? "$28 隨機"
                              : it.itemId === "td-specified"
                                ? "$31 指定"
                                : ""}
                          </span>
                        </div>
                        {it.note && (
                          <div className="mt-0.5 border-l-2 border-chop pl-2 text-[12px] text-chop">
                            指定餸菜：{it.note}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-2 font-mono text-[11px] text-warmgrey">
                    {PAY_LABEL[o.paymentMethod]}・小計 ${o.itemsSubtotal.toFixed(2)}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Btn
                      tone="jade"
                      disabled={busy === o.id + "pickup"}
                      onClick={() => act(o.id, "pickup", {}, "已領取餐點・ETA 已推送")}
                    >
                      ✓ 已領取餐點
                    </Btn>
                    <div className="flex items-center gap-1">
                      <input
                        className="w-16 border border-rule px-1.5 py-1 font-mono text-[12px]"
                        placeholder="實收"
                        value={prices[o.id] ?? ""}
                        onChange={(e) => setPrices((p) => ({ ...p, [o.id]: e.target.value }))}
                      />
                      <button
                        className="border border-ink px-2 py-1 text-[11px] hover:bg-ink hover:text-paper"
                        onClick={() =>
                          act(
                            o.id,
                            "set_actual_price",
                            { actual: Number(prices[o.id] ?? 0) },
                            "現場價格已結算"
                          )
                        }
                      >
                        價格結算
                      </button>
                    </div>
                    <Btn
                      tone="ghost"
                      disabled={busy === o.id + "sold_out"}
                      onClick={() => act(o.id, "sold_out", {}, "已按售罄取消・全額退錢包並雙倍退券")}
                    >
                      餐點售罄・我方取消
                    </Btn>
                    {o.paymentMethod === "OCTOPUS" && (
                      <Btn
                        tone="chop"
                        disabled={busy === o.id + "octopus_insufficient"}
                        onClick={() => act(o.id, "octopus_insufficient", {}, "已取消並停權 24 小時")}
                      >
                        餘額不足・取消並停權24小時
                      </Btn>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      })}

      {picked.length > 0 && (
        <section>
          <h2 className="mb-2 border-b-2 border-ink pb-1 font-display text-xl font-black">
            送達中
          </h2>
          <div className="grid gap-2 md:grid-cols-2">
            {picked.map((o) => (
              <div
                key={o.id}
                className="flex items-center gap-3 border border-chop bg-chop/8 px-3 py-2 text-sm"
              >
                <span className="tabular font-mono font-bold">{o.orderNumber}</span>
                <span>
                  {o.customer?.className}
                  {o.customer?.classNumber} {o.customer?.name}
                </span>
                <span className="ml-auto font-mono text-[12px] text-chop">
                  ETA{" "}
                  {o.estimatedDeliveryAt
                    ? new Date(o.estimatedDeliveryAt).toLocaleTimeString("zh-HK", {
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: false,
                      })
                    : "—"}
                </span>
                <Btn
                  tone="jade"
                  disabled={busy === o.id + "deliver"}
                  onClick={() => act(o.id, "deliver", {}, "已標記送達")}
                >
                  ✓ 已送達
                </Btn>
              </div>
            ))}
          </div>
        </section>
      )}

      {done.length > 0 && (
        <section>
          <h2 className="mb-2 border-b border-ink pb-1 font-mono text-[12px] tracking-[0.24em] text-warmgrey">
            已完成／已取消
          </h2>
          <div className="space-y-1 text-[13px]">
            {done.slice(0, 12).map((o) => (
              <div key={o.id} className="flex items-center gap-3 border-b border-dashed border-rule py-1.5">
                <span className="tabular font-mono">{o.orderNumber}</span>
                <span>{RLabel[o.restaurantType as keyof typeof RLabel]}</span>
                <StatusChip status={o.status} />
                <span className="ml-auto truncate text-warmgrey">{o.cancelReason ?? o.note ?? ""}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
