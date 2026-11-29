"use client";

import { useCallback, useEffect, useState } from "react";
import { Btn, inputCls, PAY_LABEL, RLabel, StatusChip } from "@/components/ui";

type AdminData = {
  hkClock: string;
  hkDate: string;
  break2Over: boolean;
  break2End: string;
  alipayCutoff: string;
  refundTime: string;
  autoRefunded: number;
  settings: Record<string, string>;
  orders: AdminOrder[];
  users: AdminUser[];
  promos: { code: string; className: string; validDate: string; creator: string }[];
  goldPack: { count: number; value: number };
};

type AdminOrder = {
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
  octopusMemoTagged: boolean;
  cashCollected: boolean;
  cancelReason: string | null;
  note: string | null;
  paymentProofUrl: string | null;
  appliedPromoCode: string | null;
  refundDueAt: string | null;
  refundedAt: string | null;
  createdAt: string;
  items: { itemId: string; qty: number; note?: string }[];
  customer: {
    id: string;
    name: string;
    className: string;
    classNumber: number;
    wallet: number;
    gold: boolean;
    coupons: number;
  } | null;
  runner: { id: string; name: string } | null;
};

type AdminUser = {
  id: string;
  email: string;
  name: string;
  className: string;
  classNumber: number;
  role: string;
  wallet: number;
  gold: boolean;
  goldExpiresAt: string | null;
  bannedUntil: string | null;
  banReason: string | null;
  activeRunner: boolean;
  coupons: number;
};

const TABS = [
  ["verify", "支付寶核數"],
  ["collect", "404 室收款"],
  ["settle", "價格浮動・取消"],
  ["members", "會員・錢包"],
  ["settings", "營運設定"],
] as const;

export default function AdminDashboard() {
  const [data, setData] = useState<AdminData | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("verify");
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin", { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "載入失敗");
      setData(d);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "載入失敗");
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [load]);

  async function act(body: Record<string, unknown>, okMsg = "已完成") {
    setToast("");
    setError("");
    try {
      const isOrder = Boolean(body.orderId);
      const res = await fetch(isOrder ? "/api/order" : "/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "操作失敗");
      setToast(okMsg);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "操作失敗");
    }
  }

  if (error && !data)
    return <div className="border border-chop bg-chop/10 p-4 text-chop">{error}</div>;
  if (!data) return <div className="border border-rule bg-slip p-6 font-mono text-sm">讀取後台…</div>;

  const alipayPending = data.orders.filter(
    (o) => o.paymentMethod === "ALIPAY" && o.status === "PENDING_PAYMENT"
  );
  const roomPending = data.orders.filter(
    (o) =>
      (o.paymentMethod === "CASH" || o.paymentMethod === "OCTOPUS") &&
      o.status === "PENDING_PAYMENT"
  );

  return (
    <div className="space-y-4">
      {/* 狀態列 */}
      <div className="flex flex-wrap items-center gap-3 border border-ink bg-ink px-4 py-2 font-mono text-[12px] text-paper">
        <span className="tabular text-amber">{data.hkClock}</span>
        <span className="text-paper/60">{data.hkDate} HKT</span>
        <span className={data.break2Over ? "text-chop" : "text-jade"}>
          第二小息 {data.break2End}・{data.break2Over ? "已結束" : "進行中"}
        </span>
        <span className="text-paper/60">支付寶截數 {data.alipayCutoff}</span>
        <span className="text-paper/60">退款 {data.refundTime}</span>
        {data.autoRefunded > 0 && (
          <span className="bg-jade px-2 py-0.5">已自動過帳 {data.autoRefunded} 筆退款</span>
        )}
        <button
          onClick={load}
          className="ml-auto border border-paper/50 px-2 py-0.5 tracking-widest hover:bg-paper hover:text-ink"
        >
          重新整理
        </button>
      </div>

      {toast && (
        <div className="border border-jade bg-jade/10 px-3 py-2 text-sm text-jade">{toast}</div>
      )}
      {error && (
        <div className="border border-chop bg-chop/10 px-3 py-2 text-sm text-chop">{error}</div>
      )}

      {/* 分頁 */}
      <div className="flex flex-wrap gap-1 border-b-2 border-ink">
        {TABS.map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`-mb-0.5 border-2 border-b-0 px-3 py-1.5 text-sm tracking-[0.12em] ${
              tab === k
                ? "border-ink bg-slip font-bold"
                : "border-transparent text-warmgrey hover:text-ink"
            }`}
          >
            {label}
            {k === "verify" && alipayPending.length > 0 && (
              <b className="ml-1.5 bg-chop px-1.5 text-paper">{alipayPending.length}</b>
            )}
            {k === "collect" && roomPending.length > 0 && (
              <b className="ml-1.5 bg-chop px-1.5 text-paper">{roomPending.length}</b>
            )}
          </button>
        ))}
      </div>

      {tab === "verify" && (
        <section className="space-y-3">
          <p className="text-sm text-warmgrey">
            顯示 {data.alipayCutoff} 前提交之截圖；逾時轉帳可一鍵取消並排程 {data.refundTime}{" "}
            退款（同時沒收隨機一張優惠券）。
          </p>
          {alipayPending.length === 0 && (
            <div className="border border-dashed border-rule bg-slip p-6 text-center text-sm text-warmgrey">
              沒有待核數的支付寶訂單
            </div>
          )}
          {alipayPending.map((o) => (
            <div key={o.id} className="border border-rule bg-slip p-3">
              <div className="flex flex-wrap items-center gap-2">
                <b className="tabular font-mono text-lg">{o.orderNumber}</b>
                <StatusChip status={o.status} />
                <span className="text-sm">
                  {o.customer?.name}・{o.customer?.className}
                  {o.customer?.classNumber}
                </span>
                <span className="text-sm text-warmgrey">{RLabel[o.restaurantType]}</span>
                <span className="tabular ml-auto font-mono font-bold">
                  ${o.totalPayable.toFixed(2)}
                </span>
              </div>
              <div className="mt-2 grid gap-3 sm:grid-cols-[200px_1fr]">
                {o.paymentProofUrl ? (
                  <img
                    src={o.paymentProofUrl}
                    alt="支付寶截圖"
                    className="max-h-48 w-full border border-rule object-contain"
                  />
                ) : (
                  <div className="border border-dashed border-chop p-3 text-sm text-chop">
                    未上載截圖
                  </div>
                )}
                <div className="space-y-2 text-sm">
                  <div className="font-mono text-[11px] text-warmgrey">
                    提交時間 {new Date(o.createdAt).toLocaleString("zh-HK", { hour12: false })}
                    {o.appliedPromoCode && `・同班 ${o.appliedPromoCode}`}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Btn
                      tone="jade"
                      onClick={() =>
                        act({ orderId: o.id, action: "confirm_payment" }, "已確認收款並隨機派單")
                      }
                    >
                      ✓ 確認已收款・隨機派單
                    </Btn>
                    <Btn
                      tone="chop"
                      onClick={() =>
                        act(
                          { orderId: o.id, action: "cancel_late_alipay" },
                          `已取消，排程 ${data.refundTime} 退款`
                        )
                      }
                    >
                      ⏱ 逾時取消・{data.refundTime} 退款
                    </Btn>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </section>
      )}

      {tab === "collect" && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-warmgrey">
              第二個小息（{data.break2End}）前於 404 室收取現金／實體八達通並貼 Memo 紙。
            </p>
            <Btn
              tone="chop"
              disabled={!data.break2Over}
              onClick={() =>
                act(
                  { action: "cancel_all_overdue" },
                  "已一鍵取消所有逾時未付訂單並沒收隨機優惠券"
                )
              }
              className="ml-auto"
            >
              一鍵取消所有逾時未付訂單
            </Btn>
          </div>
          {!data.break2Over && (
            <p className="border border-dashed border-amber bg-amber/10 px-3 py-2 text-[13px]">
              未到 {data.break2End}，批量取消功能暫時鎖定。
            </p>
          )}

          {roomPending.length === 0 && (
            <div className="border border-dashed border-rule bg-slip p-6 text-center text-sm text-warmgrey">
              沒有待收款訂單
            </div>
          )}

          {["CASH", "OCTOPUS"].map((m) => {
            const list = roomPending.filter((o) => o.paymentMethod === m);
            if (!list.length) return null;
            return (
              <div key={m}>
                <div className="mb-2 mt-4 border-b border-ink pb-1 font-mono text-[12px] tracking-[0.24em]">
                  {PAY_LABEL[m]}・{list.length} 單
                </div>
                <div className="overflow-x-auto border border-rule bg-slip">
                  <table className="w-full min-w-[720px] text-sm">
                    <thead className="border-b border-rule bg-paper text-left font-mono text-[11px] tracking-[0.16em] text-warmgrey">
                      <tr>
                        <th className="px-3 py-2">編號</th>
                        <th className="px-3 py-2">班別・姓名</th>
                        <th className="px-3 py-2">餐廳</th>
                        <th className="px-3 py-2">金額</th>
                        <th className="px-3 py-2">狀態</th>
                        <th className="px-3 py-2 text-right">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-dashed divide-rule">
                      {list.map((o) => (
                        <tr key={o.id}>
                          <td className="tabular px-3 py-2 font-mono font-bold">{o.orderNumber}</td>
                          <td className="px-3 py-2">
                            {o.customer?.className}
                            {o.customer?.classNumber} {o.customer?.name}
                          </td>
                          <td className="px-3 py-2">{RLabel[o.restaurantType]}</td>
                          <td className="tabular px-3 py-2 font-mono">
                            ${o.totalPayable.toFixed(2)}
                          </td>
                          <td className="px-3 py-2 text-[12px]">
                            {m === "OCTOPUS"
                              ? o.octopusMemoTagged
                                ? "✓ 已收卡・Memo 已貼"
                                : "✗ 未收卡"
                              : o.cashCollected
                                ? "✓ 已收款"
                                : "✗ 未收款"}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <div className="flex justify-end gap-1.5">
                              <Btn
                                tone="jade"
                                onClick={() =>
                                  act(
                                    { orderId: o.id, action: "collect", method: m },
                                    "已收款並隨機派單"
                                  )
                                }
                              >
                                {m === "OCTOPUS" ? "收卡＋確認" : "確認收款"}
                              </Btn>
                              <Btn
                                tone="ghost"
                                onClick={() =>
                                  act(
                                    { orderId: o.id, action: "cancel_overdue" },
                                    "已取消未付款訂單"
                                  )
                                }
                              >
                                取消
                              </Btn>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {tab === "settle" && <SettleTab data={data} act={act} />}

      {tab === "members" && <MembersTab data={data} act={act} />}

      {tab === "settings" && <SettingsTab data={data} act={act} />}
    </div>
  );
}

function SettleTab({
  data,
  act,
}: {
  data: AdminData;
  act: (b: Record<string, unknown>, m?: string) => Promise<void>;
}) {
  const [prices, setPrices] = useState<Record<string, string>>({});
  const rows = data.orders.filter((o) => !o.status.startsWith("CANCELLED"));

  return (
    <section className="space-y-3">
      <p className="text-sm text-warmgrey">
        輸入餐廳實際金額：平過標價自動退回錢包；貴過標價記錄由運費／手續費補貼。售罄／我方問題取消則全額退回並雙倍退券。
      </p>
      <div className="overflow-x-auto border border-rule bg-slip">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="border-b border-rule bg-paper text-left font-mono text-[11px] tracking-[0.16em] text-warmgrey">
            <tr>
              <th className="px-3 py-2">編號</th>
              <th className="px-3 py-2">顧客</th>
              <th className="px-3 py-2">餐廳</th>
              <th className="px-3 py-2">標價</th>
              <th className="px-3 py-2">實收</th>
              <th className="px-3 py-2">狀態</th>
              <th className="px-3 py-2 text-right">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-dashed divide-rule">
            {rows.map((o) => (
              <tr key={o.id}>
                <td className="px-3 py-2">
                  <span className="tabular font-mono font-bold">{o.orderNumber}</span>
                  <span className="ml-2 text-[11px] text-warmgrey">{PAY_LABEL[o.paymentMethod]}</span>
                </td>
                <td className="px-3 py-2">
                  {o.customer?.className}
                  {o.customer?.classNumber} {o.customer?.name}
                </td>
                <td className="px-3 py-2">{RLabel[o.restaurantType]}</td>
                <td className="tabular px-3 py-2 font-mono">${o.itemsSubtotal.toFixed(2)}</td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-1">
                    <input
                      className="w-20 border border-rule px-1.5 py-1 font-mono text-[13px]"
                      placeholder={o.actualStorePrice?.toFixed(2) ?? "0.00"}
                      value={prices[o.id] ?? ""}
                      onChange={(e) => setPrices((p) => ({ ...p, [o.id]: e.target.value }))}
                    />
                    <button
                      className="border border-jade px-1.5 py-1 text-[11px] text-jade hover:bg-jade hover:text-paper"
                      onClick={() =>
                        act(
                          {
                            orderId: o.id,
                            action: "set_actual_price",
                            actual: Number(prices[o.id] ?? 0),
                          },
                          "已結算價格差額"
                        )
                      }
                    >
                      結算
                    </button>
                  </div>
                </td>
                <td className="px-3 py-2">
                  <StatusChip status={o.status} />
                </td>
                <td className="px-3 py-2 text-right">
                  <div className="flex justify-end gap-1.5">
                    <Btn
                      tone="ink"
                      onClick={() =>
                        act(
                          { orderId: o.id, action: "cancel_our_fault", reason: "餐廳售罄／我方問題" },
                          "已全額退回錢包並雙倍退券"
                        )
                      }
                    >
                      售罄・我方取消
                    </Btn>
                    <Btn
                      tone="ghost"
                      onClick={() =>
                        act(
                          {
                            orderId: o.id,
                            action: "cancel_customer_fault",
                            reason: "顧客責任取消",
                            mode: "FOOD_ONLY",
                          },
                          "已按顧客責任取消"
                        )
                      }
                    >
                      顧客責任取消
                    </Btn>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function MembersTab({
  data,
  act,
}: {
  data: AdminData;
  act: (b: Record<string, unknown>, m?: string) => Promise<void>;
}) {
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const gold = data.goldPack;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap gap-3 border border-amber bg-amber/12 px-4 py-2 text-sm">
        <b>金會員禮包：{gold.count} 張 / 總值 ${gold.value}</b>
        <span className="text-ink-soft">開通後自動原子性派發至該帳戶</span>
      </div>
      <div className="overflow-x-auto border border-rule bg-slip">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="border-b border-rule bg-paper text-left font-mono text-[11px] tracking-[0.16em] text-warmgrey">
            <tr>
              <th className="px-3 py-2">班別・座號</th>
              <th className="px-3 py-2">姓名</th>
              <th className="px-3 py-2">電郵</th>
              <th className="px-3 py-2">錢包</th>
              <th className="px-3 py-2">券</th>
              <th className="px-3 py-2">狀態</th>
              <th className="px-3 py-2 text-right">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-dashed divide-rule">
            {data.users.map((u) => (
              <tr key={u.id} className={u.role !== "CUSTOMER" ? "bg-paper/60" : ""}>
                <td className="px-3 py-2 font-mono">
                  {u.className}-{String(u.classNumber).padStart(2, "0")}
                </td>
                <td className="px-3 py-2">
                  {u.name}
                  {u.role !== "CUSTOMER" && (
                    <b className="ml-1.5 bg-ink px-1.5 py-0.5 text-[10px] text-paper">{u.role}</b>
                  )}
                </td>
                <td className="px-3 py-2 text-[12px] text-warmgrey">{u.email}</td>
                <td className="tabular px-3 py-2 font-mono">${u.wallet.toFixed(2)}</td>
                <td className="tabular px-3 py-2 font-mono">{u.coupons}</td>
                <td className="px-3 py-2 text-[11px]">
                  {u.gold && <span className="bg-amber px-1.5 py-0.5">金會員</span>}
                  {u.activeRunner && (
                    <span className="ml-1 bg-jade px-1.5 py-0.5 text-paper">當值派送員</span>
                  )}
                  {u.bannedUntil && new Date(u.bannedUntil).getTime() > Date.now() && (
                    <span className="ml-1 bg-chop px-1.5 py-0.5 text-paper">
                      停權至 {new Date(u.bannedUntil).toLocaleTimeString("zh-HK", { hour12: false })}
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 text-right">
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    <input
                      className="w-16 border border-rule px-1.5 py-1 font-mono text-[13px]"
                      placeholder="增值"
                      value={amounts[u.id] ?? ""}
                      onChange={(e) => setAmounts((a) => ({ ...a, [u.id]: e.target.value }))}
                    />
                    <button
                      className="border border-jade px-2 py-1 text-[11px] text-jade hover:bg-jade hover:text-paper"
                      onClick={() =>
                        act(
                          { action: "topup", userId: u.id, amount: Number(amounts[u.id] ?? 0) },
                          "錢包已增值"
                        )
                      }
                    >
                      入數
                    </button>
                    <button
                      className="border border-amber px-2 py-1 text-[11px] hover:bg-amber"
                      onClick={() => act({ action: "activate_gold", userId: u.id }, "已開通金會員並派 23 張券")}
                    >
                      開金
                    </button>
                    <button
                      className="border border-ink px-2 py-1 text-[11px] hover:bg-ink hover:text-paper"
                      onClick={() =>
                        act(
                          {
                            action: "toggle_runner",
                            userId: u.id,
                            active: !u.activeRunner,
                          },
                          "已更新當值派送員"
                        )
                      }
                    >
                      {u.activeRunner ? "取消當值" : "設為當值"}
                    </button>
                    <button
                      className="border border-rule px-2 py-1 text-[11px] hover:border-ink"
                      onClick={() => act({ action: "grant_coupon", userId: u.id }, "已補發免運券")}
                    >
                      補券
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div>
        <div className="mb-2 border-b border-ink pb-1 font-mono text-[11px] tracking-[0.24em] text-warmgrey">
          同班優惠代碼（今日）
        </div>
        <div className="flex flex-wrap gap-2">
          {data.promos.length === 0 && (
            <span className="text-sm text-warmgrey">今日尚無同學發起同班優惠</span>
          )}
          {data.promos.map((p) => (
            <span key={p.code} className="border border-jade bg-jade/10 px-2 py-1 font-mono text-[12px]">
              {p.code}・{p.creator}・{p.validDate}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

function SettingsTab({
  data,
  act,
}: {
  data: AdminData;
  act: (b: Record<string, unknown>, m?: string) => Promise<void>;
}) {
  const [form, setForm] = useState<Record<string, string>>({
    marquee: data.settings.marquee ?? "",
    delivery_fee: data.settings.delivery_fee ?? "3.00",
    promo_delivery_fee: data.settings.promo_delivery_fee ?? "2.00",
    platform_fee: data.settings.platform_fee ?? "1.00",
    platform_waive_rate: data.settings.platform_waive_rate ?? "90",
    eta_minutes: data.settings.eta_minutes ?? "10",
    break2_end: data.settings.break2_end ?? "11:15",
    alipay_cutoff: data.settings.alipay_cutoff ?? "07:30",
  });

  const fields: [string, string, string][] = [
    ["delivery_fee", "基本運費", "$"],
    ["promo_delivery_fee", "同班優惠運費", "$"],
    ["platform_fee", "平台手續費基礎金額", "$"],
    ["platform_waive_rate", "手續費豁免機率", "%"],
    ["eta_minutes", "領取後 ETA（分鐘）", "分"],
    ["break2_end", "第二個小息結束", "HH:MM"],
    ["alipay_cutoff", "支付寶截數", "HH:MM"],
  ];

  return (
    <section className="grid gap-5 lg:grid-cols-2">
      <div className="border border-rule bg-slip p-4">
        <h3 className="mb-3 border-b border-ink pb-1 font-display text-lg font-black">
          頂部跑馬燈公告
        </h3>
        <textarea
          className={`${inputCls} h-32`}
          value={form.marquee}
          onChange={(e) => setForm((f) => ({ ...f, marquee: e.target.value }))}
        />
        <p className="mt-1 text-[12px] text-warmgrey">以「★」分隔不同段落，儲存即時生效，無需全站暫停。</p>
        <Btn
          tone="chop"
          className="mt-3"
          onClick={() => act({ action: "save_settings", settings: { marquee: form.marquee } }, "跑馬燈已即時更新")}
        >
          儲存跑馬燈
        </Btn>
      </div>

      <div className="border border-rule bg-slip p-4">
        <h3 className="mb-3 border-b border-ink pb-1 font-display text-lg font-black">
          營運參數（UTC+8）
        </h3>
        <div className="grid grid-cols-2 gap-3">
          {fields.map(([key, label, unit]) => (
            <label key={key} className="block">
              <span className="mb-1 block font-mono text-[11px] tracking-[0.16em] text-warmgrey">
                {label}
              </span>
              <span className="flex items-center gap-1">
                <input
                  className={inputCls}
                  value={form[key] ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                />
                <span className="font-mono text-[11px] text-warmgrey">{unit}</span>
              </span>
            </label>
          ))}
        </div>
        <Btn
          tone="ink"
          className="mt-4"
          onClick={() =>
            act(
              {
                action: "save_settings",
                settings: Object.fromEntries(
                  Object.entries(form).filter(([k]) => k !== "marquee")
                ),
              },
              "營運參數已儲存"
            )
          }
        >
          儲存參數
        </Btn>
      </div>
    </section>
  );
}
