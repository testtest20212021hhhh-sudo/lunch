"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Btn, Field, inputCls } from "@/components/ui";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [className, setClassName] = useState("");
  const [classNumber, setClassNumber] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          email,
          password,
          name,
          className,
          classNumber: Number(classNumber),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "操作失敗");
      router.push(mode === "login" ? "/" : "/");
      router.refresh();
    } catch (e2) {
      setError(e2 instanceof Error ? e2.message : "操作失敗");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <div className="perforated p-[7px]">
        <form onSubmit={submit} className="slip px-6 py-7">
          <div className="text-center">
            <div className="font-display text-2xl font-black tracking-[0.18em]">堅樂快送</div>
            <div className="font-mono text-[10px] tracking-[0.3em] text-warmgrey">
              {mode === "login" ? "MEMBER LOGIN" : "NEW MEMBER REGISTRATION"}
            </div>
          </div>
          <div className="my-4 border-t border-dashed border-warmgrey/60" />

          {error && (
            <div className="mb-3 border border-chop bg-chop/10 px-3 py-2 text-sm text-chop">
              {error}
            </div>
          )}

          <div className="space-y-3">
            <Field label="電郵 EMAIL">
              <input
                className={inputCls}
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@school.hk"
              />
            </Field>
            <Field label="密碼 PASSWORD" hint={mode === "register" ? "至少 6 位" : undefined}>
              <input
                className={inputCls}
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
              />
            </Field>

            {mode === "register" && (
              <>
                <Field label="姓名 NAME">
                  <input
                    className={inputCls}
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="陳大文"
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="班別 CLASS" hint="例：3C">
                    <input
                      className={inputCls}
                      required
                      value={className}
                      onChange={(e) => setClassName(e.target.value.toUpperCase())}
                      placeholder="3C"
                    />
                  </Field>
                  <Field label="座號 NO." hint="不限同班重複">
                    <input
                      className={inputCls}
                      required
                      type="number"
                      min={1}
                      max={99}
                      value={classNumber}
                      onChange={(e) => setClassNumber(e.target.value)}
                      placeholder="15"
                    />
                  </Field>
                </div>
              </>
            )}
          </div>

          <Btn type="submit" tone="chop" disabled={busy} className="mt-5 w-full py-3">
            {busy ? "處理中…" : mode === "login" ? "登 入" : "註 冊 開 戶"}
          </Btn>

          <p className="mt-4 text-center text-[13px] text-warmgrey">
            {mode === "login" ? (
              <>
                未有戶口？{" "}
                <Link href="/register" className="text-chop underline">
                  免費註冊
                </Link>
              </>
            ) : (
              <>
                已有戶口？{" "}
                <Link href="/login" className="text-chop underline">
                  返回登入
                </Link>
              </>
            )}
          </p>
        </form>
      </div>
    </div>
  );
}
