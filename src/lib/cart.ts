"use client";

export type StoredLine = { itemId: string; qty: number; note?: string };
export type StoredCart = { restaurant: string; lines: StoredLine[] };

const KEY = "kl_cart_v1";

export function loadCart(): StoredCart | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredCart;
    if (!parsed || !Array.isArray(parsed.lines)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveCart(cart: StoredCart): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(cart));
    window.dispatchEvent(new CustomEvent("kl-cart", { detail: cart }));
  } catch {
    /* ignore */
  }
}

export function clearStoredCart(): void {
  try {
    window.localStorage.removeItem(KEY);
    window.dispatchEvent(new CustomEvent("kl-cart", { detail: null }));
  } catch {
    /* ignore */
  }
}

export function onCartChange(cb: (c: StoredCart | null) => void): () => void {
  const handler = (e: Event) => {
    const detail = (e as CustomEvent).detail as StoredCart | null;
    cb(detail !== undefined ? detail : loadCart());
  };
  window.addEventListener("kl-cart", handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener("kl-cart", handler);
    window.removeEventListener("storage", handler);
  };
}

export function cartCount(cart: StoredCart | null): number {
  return cart ? cart.lines.reduce((n, l) => n + l.qty, 0) : 0;
}
