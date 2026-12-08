"use client";

import Link from "next/link";
import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "lg" | "md" | "sm";
  loading?: boolean;
};

export function Button({ variant = "primary", size = "lg", loading, className = "", children, disabled, ...rest }: BtnProps) {
  const v = {
    primary: "bg-blue-500 text-white hover:bg-blue-600 disabled:bg-blue-200",
    secondary: "bg-blue-50 text-blue-600 hover:bg-blue-100 disabled:opacity-50",
    ghost: "bg-grey-100 text-grey-700 hover:bg-grey-200 disabled:opacity-50",
    danger: "bg-[#fee] text-red-500 hover:bg-[#fdd] disabled:opacity-50",
  }[variant];
  const s = {
    lg: "h-14 px-5 text-[17px] rounded-2xl",
    md: "h-12 px-4 text-[15px] rounded-xl",
    sm: "h-9 px-3 text-[14px] rounded-lg",
  }[size];
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={`press inline-flex items-center justify-center gap-1.5 font-semibold select-none ${v} ${s} ${className}`}
    >
      {loading ? <Spinner /> : children}
    </button>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-block h-5 w-5 animate-spin rounded-full border-[2.5px] border-current border-r-transparent ${className}`}
      aria-label="로딩 중"
    />
  );
}

export function BottomSheet({ open, onClose, children }: { open: boolean; onClose?: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center">
      <div className="animate-fade absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="animate-sheet relative w-full max-w-[480px] rounded-t-[28px] bg-white px-6 pt-7 pb-[max(24px,env(safe-area-inset-bottom))] md:rounded-[28px] md:pb-6">
        {children}
      </div>
    </div>
  );
}

let toastFn: ((msg: string) => void) | null = null;
export function toast(msg: string) {
  toastFn?.(msg);
}

export function ToastHost() {
  const [msg, setMsg] = useState<{ text: string; key: number } | null>(null);
  useEffect(() => {
    toastFn = (text) => setMsg({ text, key: Date.now() });
    return () => {
      toastFn = null;
    };
  }, []);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 2200);
    return () => clearTimeout(t);
  }, [msg]);
  if (!msg) return null;
  return (
    <div
      key={msg.key}
      className="animate-toast fixed bottom-28 left-1/2 z-[60] -translate-x-1/2 rounded-2xl bg-grey-800/95 px-5 py-3.5 text-[15px] font-medium whitespace-nowrap text-white shadow-lg md:bottom-10"
    >
      {msg.text}
    </div>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`flex items-center gap-2 ${className}`}>
      <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-gradient-to-br from-blue-400 to-blue-700">
        <svg width="18" height="18" viewBox="0 0 64 64" fill="none" aria-hidden>
          <path
            d="M36.5 8 16 36h14l-3.5 20L48 27H34l2.5-19Z"
            fill="#fff"
            stroke="#fff"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="text-[19px] font-extrabold tracking-tight text-grey-900">버스터콜</span>
    </Link>
  );
}
