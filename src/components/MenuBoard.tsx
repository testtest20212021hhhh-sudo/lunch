"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Restaurant, MenuItem } from "@/lib/menu";
import { loadCart, onCartChange, saveCart, type StoredCart } from "@/lib/cart";
import { Btn, inputCls, PAY_LABEL } from "@/components/ui";

type Props = {
  user: {
    id: string;
    name: string;
    className: string;
    classNumber: number;
    walletBalance: number;
    isGoldMember: boolean;
    bannedUntil: Date | null;
  } | null;
  restaurants: Restaurant[];
  settings: {
    deliveryFee: string;
    promoDeliveryFee: string;
    platformFee: string;
    break2End: string;
    alipayCutoff: string;
    etaMinutes: string;
  };
  coupons: {
    id: string;
    type: string;
    amount: number;
    minSpend: number;
    restricted: string | null;
    status: string;
  }[];
};

export default function MenuBoard({ user, restaurants, settings, coupons }: Props) {
  const [active, setActive] = useState(restaurants[0]?.key ?? "SIUMEI");
  const [cart, setCart] = useState<StoredCart | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    setCart(loadCart());
    return onCartChange((c) => setCart(c));
  }, []);

  const banned = Boolean(user?.bannedUntil && new Date(user.bannedUntil).getTime() > Date.now());
  const restaurant = restaurants.find((r) => r.key === active) ?? restaurants[0];
  const availableCoupons = coupons.filter((c) => c.status === "AVAILABLE");

  const total = useMemo(() => {
    if (!cart) return 0;
    const r = restaurants.find((x) => x.key === cart.restaurant);
    return cart.lines.reduce((sum, l) => {
      const item = r?.items.find((i) => i.id === l.itemId);
      return sum + (item?.price ?? 0) * l.qty;
    }, 0);
  }, [cart, restaurants]);

  function add(item: MenuItem) {
    if (!user) {
      window.location.href = "/login";
      return;
    }
    if (banned) {
      alert("帳戶停權中，禁止落單。");
      return;
    }
    const note = (notes[item.id] ?? "").trim();
    if (item.needsNote && !note) {
      alert("請先填寫指定餸菜備註（$31 指定版必須）。");
      return;
    }
    let next: StoredCart;
    if (cart && cart.restaurant !== restaurant.key) {
      if (
        cart.lines.length &&
        !confirm(`購物車內已有「${cart.restaurant}」餐點，轉到「${restaurant.name}」將清空原餐車。繼續？`)
      ) {
        return;
      }
      next = { restaurant: restaurant.key, lines: [] };
    } else if (cart) {
      next = { ...cart, lines: [...cart.lines] };
    } else {
      next = { restaurant: restaurant.key, lines: [] };
    }
    const idx = next.lines.findIndex((l) => l.itemId === item.id && (l.note ?? "") === note);
    if (idx >= 0) next.lines[idx] = { ...next.lines[idx], qty: next.lines[idx].qty + 1 };
    else next.lines.push({ itemId: item.id, qty: 1, note: note || undefined });
    saveCart(next);
    setCart(next);
    if (item.needsNote) setNotes((n) => ({ ...n, [item.id]: "" }));
  }

  function changeQty(itemId: string, delta: number, note?: string) {
    if (!cart) return;
    const lines = cart.lines
      .map((l) =>
        l.itemId === itemId && (l.note ?? "") === (note ?? "") ? { ...l, qty: l.qty + delta } : l
      )
      .filter((l) => l.qty > 0);
    const next = { ...cart, lines };
    saveCart(next);
    setCart(next);
  }

  return (
    <section id="menu" className="scroll-mt-28">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b-2 border-ink pb-2">
        <div>
          <div className="font-mono text-[11px] tracking-[0.34em] text-chop">MENU・即場購買</div>
          <h2 className="font-display text-3xl font-black tracking-tight">今日餐單</h2>
        </div>
        <div className="font-mono text-[11px] leading-5 tracking-wider text-warmgrey">
          基本運費 ${Number(settings.deliveryFee).toFixed(2)}・同班優惠 $
          {Number(settings.promoDeliveryFee).toFixed(2)}・平台手續費 ${Number(settings.platformFee).toFixed(2)}
          （90% 機率全免）
        </div>
      </div>

      {/* 餐廳分類 */}
      <div className="grid gap-3 sm:grid-cols-3">
        {restaurants.map((r) => {
          const on = r.key === active;
          return (
            <button
              key={r.key}
              onClick={() => setActive(r.key)}
              className={`group relative overflow-hidden border text-left transition ${
                on ? "border-chop ring-2 ring-chop" : "border-rule hover:border-ink"
              }`}
            >
              <img
                src={r.image.startsWith("/") ? r.image : `/${r.image}`}
                alt={r.name}
                className={`h-28 w-full object-cover transition ${on ? "opacity-95" : "opacity-70 grayscale-[0.35]"}`}
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink to-transparent p-2.5 pt-8">
                <div className="font-display text-lg font-black text-paper">{r.name}</div>
                <div className="font-mono text-[10px] tracking-[0.22em] text-paper/70">
                  {r.roman}・{r.hours}
                </div>
              </div>
              {on && (
                <span className="absolute right-2 top-2 bg-chop px-2 py-0.5 font-mono text-[10px] tracking-[0.2em] text-paper">
                  選擇中
                </span>
              )}
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-sm text-ink-soft">{restaurant.blurb}</p>

      {/* 餐點列表 */}
      <div className="mt-5 border border-rule bg-slip p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-display text-xl font-black">{restaurant.name}・價目表</h3>
          <span className="font-mono text-[11px] tracking-[0.2em] text-warmgrey">
            單價（港幣）
          </span>
        </div>

        <ul className="divide-y divide-dashed divide-rule">
          {restaurant.items.map((item) => {
            const isDish = restaurant.key === "TWODISH" && item.mode;
            if (isDish) {
              return (
                <li key={item.id} className="py-4">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-display text-lg font-bold">{item.name}</span>
                    <span
                      className={`px-2 py-0.5 font-mono text-[11px] tracking-[0.14em] ${
                        item.mode === "SPECIFIED"
                          ? "bg-chop text-paper"
                          : "bg-ink text-paper"
                      }`}
                    >
                      {item.mode === "SPECIFIED" ? "$31 指定 +$3" : "$28 隨機"}
                    </span>
                    <span className="leader" />
                    <span className="tabular font-mono text-lg font-bold">
                      ${item.price.toFixed(2)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-warmgrey">{item.desc}</p>
                  {item.needsNote && (
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                      <input
                        className={inputCls}
                        placeholder="指定心水餸菜（必填，例：薯仔炆牛腩、豉油雞翼）"
                        value={notes[item.id] ?? ""}
                        onChange={(e) => setNotes((n) => ({ ...n, [item.id]: e.target.value }))}
                      />
                      <Btn tone="chop" onClick={() => add(item)} className="shrink-0">
                        加入餐車
                      </Btn>
                    </div>
                  )}
                  {!item.needsNote && (
                    <div className="mt-2">
                      <Btn tone="ink" onClick={() => add(item)}>
                        加入餐車
                      </Btn>
                    </div>
                  )}
                </li>
              );
            }
            return (
              <li key={item.id} className="flex items-baseline gap-2 py-3">
                <div className="min-w-0">
                  <div className="font-medium">{item.name}</div>
                  <div className="text-[13px] text-warmgrey">{item.desc}</div>
                </div>
                <span className="leader" />
                <span className="tabular font-mono font-bold">${item.price.toFixed(2)}</span>
                <button
                  onClick={() => add(item)}
                  className="ml-2 h-8 w-8 shrink-0 border border-ink text-lg leading-none transition hover:bg-ink hover:text-paper"
                  aria-label={`加入 ${item.name}`}
                >
                  +
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* 優惠券 */}
      {user && (
        <div className="mt-6">
          <div className="mb-2 font-mono text-[11px] tracking-[0.3em] text-warmgrey">
            我的優惠券・{availableCoupons.length} 張可用
          </div>
          {availableCoupons.length === 0 ? (
            <p className="text-sm text-warmgrey">
              暫無可用優惠券 — 升級金會員即時派發 23 張、總值 $170。
            </p>
          ) : (
            <div className="flex gap-2 overflow-x-auto pb-2">
              {availableCoupons.slice(0, 12).map((c) => (
                <div
                  key={c.id}
                  className="min-w-[150px] shrink-0 border border-dashed border-chop bg-chop/8 px-3 py-2"
                >
                  <div className="tabular font-mono text-lg font-bold text-chop">
                    ${c.amount.toFixed(0)}
                  </div>
                  <div className="text-[11px] leading-tight text-ink-soft">
                    {c.type === "FREE_SIUMEI_25"
                      ? "免費燒味飯・限燒味飯"
                      : c.type === "FREE_DELIVERY_3"
                        ? "免運費券"
                        : `滿 $${c.minSpend} 減 $${c.amount}`}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 餐車 */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-ink bg-slip/97 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5">
          <div className="min-w-0 flex-1">
            {cart && cart.lines.length ? (
              <>
                <div className="truncate font-mono text-[11px] tracking-[0.16em] text-warmgrey">
                  {cart.lines.length} 項・{restaurants.find((r) => r.key === cart.restaurant)?.name}
                  {"　"}付款方式於結帳頁選擇
                </div>
                <div className="tabular font-mono text-lg font-bold leading-tight">
                  ${total.toFixed(2)}
                  <span className="ml-2 text-[11px] font-normal text-warmgrey">
                    + 運費 ${Number(settings.deliveryFee).toFixed(2)}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="font-mono text-[11px] tracking-[0.16em] text-warmgrey">
                  餐車空置・{settings.alipayCutoff} 前可用支付寶
                </div>
                <div className="text-sm text-ink-soft">由左方餐單加入餐點</div>
              </>
            )}
          </div>

          {cart && cart.lines.length > 0 && (
            <div className="hidden gap-1 sm:flex">
              {cart.lines.map((l) => (
                <span
                  key={l.itemId + (l.note ?? "")}
                  className="flex items-center gap-1 border border-rule px-1.5 py-1 font-mono text-[11px]"
                >
                  ×{l.qty}
                  <button
                    className="px-1 text-chop hover:font-bold"
                    onClick={() => changeQty(l.itemId, -1, l.note)}
                  >
                    −
                  </button>
                </span>
              ))}
            </div>
          )}

          <Link
            href={user ? "/checkout" : "/login"}
            className={`shrink-0 border px-5 py-2.5 text-sm font-medium tracking-[0.14em] ${
              cart && cart.lines.length
                ? "border-chop bg-chop text-paper hover:bg-chop-dark"
                : "border-rule bg-transparent text-warmgrey"
            }`}
          >
            {user ? "前往結帳 →" : "登入後落單 →"}
          </Link>
        </div>
      </div>

      <div className="h-16" />
      <p className="text-center font-mono text-[11px] tracking-[0.2em] text-warmgrey">
        PAYMENTS: {Object.values(PAY_LABEL).join(" / ")} ・ HKT {settings.break2End} 前 404 室交收
      </p>
    </section>
  );
}
