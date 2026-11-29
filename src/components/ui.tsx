import type { ReactNode } from "react";

export const STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: "待付款/待核數",
  CONFIRMED: "已確認・已派單",
  PICKED_UP: "已領取・送達中",
  DELIVERED: "已送達",
  CANCELLED_OUR_FAULT: "我方/售罄取消",
  CANCELLED_CUSTOMER_FAULT: "顧客責任取消",
};

export const STATUS_STYLE: Record<string, string> = {
  PENDING_PAYMENT: "bg-amber/25 text-ink border-amber",
  CONFIRMED: "bg-ink text-paper border-ink",
  PICKED_UP: "bg-chop text-paper border-chop",
  DELIVERED: "bg-jade text-paper border-jade",
  CANCELLED_OUR_FAULT: "bg-warmgrey/20 text-ink-soft border-warmgrey",
  CANCELLED_CUSTOMER_FAULT: "bg-chop/12 text-chop border-chop",
};

export const PAY_LABEL: Record<string, string> = {
  ALIPAY: "支付寶",
  CASH: "現金",
  OCTOPUS: "八達通",
};

export const RLabel: Record<string, string> = {
  SIUMEI: "燒味飯",
  THAI: "泰國嘢",
  TWODISH: "兩餸飯",
};

export function StatusChip({ status }: { status: string }) {
  return (
    <span
      className={`inline-block border px-2 py-0.5 font-mono text-[11px] tracking-[0.12em] ${
        STATUS_STYLE[status] ?? "border-rule bg-slip"
      }`}
    >
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

export function SectionTitle({
  kicker,
  children,
  right,
}: {
  kicker?: string;
  children: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4 border-b-2 border-ink pb-2">
      <div>
        {kicker && (
          <div className="font-mono text-[11px] tracking-[0.34em] text-chop">{kicker}</div>
        )}
        <h2 className="font-display text-2xl font-black tracking-tight sm:text-3xl">{children}</h2>
      </div>
      {right}
    </div>
  );
}

export function MoneyRow({
  label,
  value,
  hint,
  tone = "normal",
  strike,
}: {
  label: ReactNode;
  value: string;
  hint?: ReactNode;
  tone?: "normal" | "green" | "muted" | "total";
  strike?: string;
}) {
  const toneCls =
    tone === "green"
      ? "text-jade"
      : tone === "muted"
        ? "text-warmgrey"
        : tone === "total"
          ? "text-chop"
          : "text-ink";
  return (
    <div className="flex items-baseline py-1.5 text-sm">
      <span className={tone === "total" ? "font-bold" : "text-ink-soft"}>{label}</span>
      <span className="leader" />
      <span className="tabular font-mono">
        {strike && (
          <span className="mr-2 text-warmgrey line-through">${strike}</span>
        )}
        <b className={toneCls}>{value}</b>
      </span>
      {hint && <span className="ml-2 text-[11px] text-warmgrey">{hint}</span>}
    </div>
  );
}

export function Btn({
  children,
  onClick,
  type = "button",
  tone = "ink",
  disabled,
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  tone?: "ink" | "chop" | "jade" | "ghost" | "amber";
  disabled?: boolean;
  className?: string;
}) {
  const tones = {
    ink: "bg-ink text-paper border-ink hover:bg-chop hover:border-chop",
    chop: "bg-chop text-paper border-chop hover:bg-chop-dark hover:border-chop-dark",
    jade: "bg-jade text-paper border-jade hover:opacity-90",
    amber: "bg-amber text-ink border-amber hover:brightness-95",
    ghost: "bg-transparent text-ink border-ink hover:bg-ink hover:text-paper",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`border px-4 py-2 text-sm font-medium tracking-[0.1em] transition disabled:cursor-not-allowed disabled:opacity-40 ${
        tones[tone]
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block font-mono text-[11px] tracking-[0.2em] text-warmgrey">
        {label}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-warmgrey">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full border border-rule bg-slip px-3 py-2 text-sm outline-none focus:border-ink focus:ring-1 focus:ring-ink";

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="border border-dashed border-warmgrey/60 bg-slip/70 px-4 py-10 text-center text-sm text-warmgrey">
      {children}
    </div>
  );
}
