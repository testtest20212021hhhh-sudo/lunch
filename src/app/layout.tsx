import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import "./globals.css";
import { getCurrentUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { humanizeMs, msUntil } from "@/lib/time";
import LogoutButton from "@/components/LogoutButton";

export const metadata: Metadata = {
  title: "堅樂快送・校園午膳代購與派送",
  description:
    "學生團隊營運之校園午膳代購平台：無電話預訂、07:30 支付寶截數、404 室第二小息收現／八達通、即時 ETA 追蹤。",
};

const NAV = [
  { href: "/", label: "點餐" },
  { href: "/orders", label: "我的訂單" },
  { href: "/runner", label: "派送員" },
  { href: "/admin", label: "管理後台" },
];

function Seal() {
  return (
    <svg viewBox="0 0 48 48" className="h-9 w-9 shrink-0" aria-hidden="true">
      <rect x="2.5" y="2.5" width="43" height="43" rx="4" fill="#C6321C" />
      <rect x="6.5" y="6.5" width="35" height="35" rx="2" fill="none" stroke="#F2EDE3" strokeWidth="1.4" />
      <path
        d="M13 17h22M13 24h22M13 31h22M18 13v22M30 13v22"
        stroke="#F2EDE3"
        strokeWidth="2.4"
        strokeLinecap="square"
        opacity="0.92"
      />
      <path d="M14 14l20 20M34 14L14 34" stroke="#F2EDE3" strokeWidth="1" opacity="0.35" />
    </svg>
  );
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [user, cfg] = await Promise.all([getCurrentUser(), getSettings()]);
  const marquee = cfg.marquee;
  const bannedLeft = user?.bannedUntil ? msUntil(user.bannedUntil) : -1;
  const banned = bannedLeft > 0;

  return (
    <html lang="zh-Hant-HK">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;700&family=Noto+Sans+TC:wght@400;500;700&family=Noto+Serif+TC:wght@700;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen antialiased">
        {/* 跑馬燈公告 */}
        <div className="overflow-hidden border-b border-chop-dark bg-chop text-paper">
          <div className="marquee-track py-1.5 text-[13px] tracking-[0.22em]">
            {[0, 1].map((i) => (
              <span key={i} className="flex shrink-0 items-center gap-10 pr-10">
                {(marquee || "堅樂快送").split("★").map((seg, idx) => (
                  <span key={idx} className="whitespace-nowrap">
                    {seg.trim()}
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>

        {/* 停權橫幅 */}
        {banned && (
          <div className="border-b-2 border-ink bg-ink px-4 py-2 text-paper">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
              <span className="bg-chop px-2 py-0.5 font-bold tracking-[0.2em]">停權中</span>
              <span>
                原因：{user?.banReason ?? "違反平台規則"} — 解鎖倒數
                <span className="tabular mx-1.5 font-mono text-amber">{humanizeMs(bannedLeft)}</span>
                ，期間禁止落單，滿 24 小時自動解封。
              </span>
            </div>
          </div>
        )}

        <header className="sticky top-0 z-50 border-b border-rule bg-paper/92 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5">
            <Link href="/" className="flex items-center gap-2.5">
              <Seal />
              <span className="leading-none">
                <span className="block font-display text-lg font-black tracking-tight">堅樂快送</span>
                <span className="block font-mono text-[10px] tracking-[0.3em] text-warmgrey">
                  CAMPUS LUNCH
                </span>
              </span>
            </Link>

            <nav className="ml-auto hidden items-center gap-1 sm:flex">
              {NAV.map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  className="rounded-sm px-3 py-1.5 text-sm tracking-[0.14em] text-ink-soft transition hover:bg-ink hover:text-paper"
                >
                  {n.label}
                </Link>
              ))}
            </nav>

            <div className="ml-auto flex items-center gap-2 sm:ml-3">
              {user ? (
                <>
                  <span className="hidden border border-rule bg-slip px-2.5 py-1 font-mono text-xs sm:inline">
                    錢包{" "}
                    <b className="tabular text-jade">${user.walletBalance.toFixed(2)}</b>
                  </span>
                  {user.isGoldMember && (
                    <span className="bg-amber px-2 py-1 font-mono text-xs font-bold text-ink">
                      金會員
                    </span>
                  )}
                  <LogoutButton />
                </>
              ) : (
                <Link
                  href="/login"
                  className="border border-ink bg-ink px-3 py-1.5 text-xs tracking-[0.18em] text-paper hover:bg-chop hover:border-chop"
                >
                  登入 / 註冊
                </Link>
              )}
            </div>
          </div>

          {/* 手機導覽 */}
          <nav className="flex border-t border-rule sm:hidden">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className="flex-1 border-r border-rule py-2 text-center text-[12px] tracking-[0.14em] last:border-r-0"
              >
                {n.label}
              </Link>
            ))}
          </nav>
        </header>

        <main className="mx-auto max-w-6xl px-4 pb-24 pt-6">{children}</main>

        <footer className="border-t border-rule bg-slip">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-warmgrey sm:flex-row sm:items-center sm:justify-between">
            <span className="font-mono tracking-[0.2em]">堅樂快送 JIAN LE EXPRESS</span>
            <span>香港時間 UTC+8・截數 07:30・404 室第二小息收款・退款 16:30</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
