"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { fmtDate, fmtTimeShort, slotKey } from "@/lib/types";
import { Chevron } from "./CreateForm";

const TIME_COL = 44;
const MIN_COL = 46;
const MAX_COLS = 7;

export type Cell = { di: number; ti: number; key: string };

type Props = {
  dates: string[];
  times: number[];
  cellClass: (key: string) => string;
  editable?: boolean;
  /** edit mode: called with keys in rectangle when dragging */
  onPaintStart?: (key: string) => void;
  onPaint?: (keys: string[]) => void;
  onPaintEnd?: () => void;
  /** view mode */
  activeKey?: string | null;
  onActivate?: (key: string | null) => void;
  footer?: ReactNode;
};

export default function SlotGrid({
  dates,
  times,
  cellClass,
  editable,
  onPaintStart,
  onPaint,
  onPaintEnd,
  activeKey,
  onActivate,
  footer,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(Math.min(dates.length, 5));
  const [page, setPage] = useState(0);
  const drag = useRef<{ di: number; ti: number } | null>(null);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth - TIME_COL;
      setCols(Math.max(1, Math.min(MAX_COLS, dates.length, Math.floor(w / MIN_COL))));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [dates.length]);

  const pages = Math.max(1, Math.ceil(dates.length / cols));
  const safePage = Math.min(page, pages - 1);
  const start = safePage * cols;
  const visible = dates.slice(start, start + cols);

  useEffect(() => {
    if (!editable) return;
    const end = () => {
      if (drag.current) {
        drag.current = null;
        onPaintEnd?.();
      }
    };
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    return () => {
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
  }, [editable, onPaintEnd]);

  function cellAt(x: number, y: number): Cell | null {
    const el = (document.elementFromPoint(x, y) as HTMLElement | null)?.closest<HTMLElement>("[data-di]");
    if (!el || !wrapRef.current?.contains(el)) return null;
    const di = Number(el.dataset.di);
    const ti = Number(el.dataset.ti);
    return { di, ti, key: slotKey(dates[di], times[ti]) };
  }

  function rectKeys(a: { di: number; ti: number }, b: { di: number; ti: number }) {
    const keys: string[] = [];
    for (let d = Math.min(a.di, b.di); d <= Math.max(a.di, b.di); d++)
      for (let t = Math.min(a.ti, b.ti); t <= Math.max(a.ti, b.ti); t++) keys.push(slotKey(dates[d], times[t]));
    return keys;
  }

  const rangeLabel =
    visible.length > 0
      ? visible.length === 1
        ? fmtDate(visible[0]).md
        : `${fmtDate(visible[0]).md} – ${fmtDate(visible[visible.length - 1]).md}`
      : "";

  return (
    <div ref={wrapRef} className="w-full select-none">
      {pages > 1 && (
        <div className="mb-2 flex items-center justify-between">
          <button
            className="press flex h-9 w-9 items-center justify-center rounded-full bg-grey-100 text-grey-700 disabled:opacity-30"
            disabled={safePage === 0}
            onClick={() => setPage(safePage - 1)}
            aria-label="이전 날짜"
          >
            <Chevron dir="left" />
          </button>
          <span className="text-[14px] font-semibold text-grey-600">
            {rangeLabel} <span className="text-grey-400">· {safePage + 1}/{pages}</span>
          </span>
          <button
            className="press flex h-9 w-9 items-center justify-center rounded-full bg-grey-100 text-grey-700 disabled:opacity-30"
            disabled={safePage >= pages - 1}
            onClick={() => setPage(safePage + 1)}
            aria-label="다음 날짜"
          >
            <Chevron dir="right" />
          </button>
        </div>
      )}

      <div className="flex">
        {/* time labels */}
        <div style={{ width: TIME_COL }} className="shrink-0 pt-[46px]">
          {times.map((m, ti) => (
            <div key={m} className="relative h-[22px] md:h-6">
              {m % 60 === 0 && (
                <span className="absolute -top-[7px] right-2 text-[11px] font-medium text-grey-500 tabular-nums">
                  {fmtTimeShort(m)}
                </span>
              )}
              {ti === times.length - 1 && (m + 30) % 60 === 0 && (
                <span className="absolute -bottom-[7px] right-2 text-[11px] font-medium text-grey-500 tabular-nums">
                  {fmtTimeShort(m + 30)}
                </span>
              )}
            </div>
          ))}
        </div>

        <div
          className={`grid flex-1 ${editable ? "touch-none" : ""}`}
          style={{ gridTemplateColumns: `repeat(${visible.length}, minmax(0, 1fr))` }}
          onPointerDown={(e) => {
            const c = cellAt(e.clientX, e.clientY);
            if (!c) return;
            if (editable) {
              (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
              drag.current = { di: c.di, ti: c.ti };
              onPaintStart?.(c.key);
              onPaint?.([c.key]);
            } else {
              onActivate?.(activeKey === c.key && e.pointerType !== "mouse" ? null : c.key);
            }
          }}
          onPointerMove={(e) => {
            if (editable) {
              if (!drag.current) return;
              const c = cellAt(e.clientX, e.clientY);
              if (c) onPaint?.(rectKeys(drag.current, c));
            } else if (e.pointerType === "mouse") {
              const c = cellAt(e.clientX, e.clientY);
              if (c) onActivate?.(c.key);
            }
          }}
          onPointerLeave={(e) => {
            if (!editable && e.pointerType === "mouse") onActivate?.(null);
          }}
        >
          {visible.map((d, vi) => {
            const di = start + vi;
            const f = fmtDate(d);
            return (
              <div key={d} className="min-w-0">
                <div className="flex h-[46px] flex-col items-center justify-center leading-tight">
                  <span className={`text-[12px] font-medium ${f.day === 0 ? "text-red-500" : f.day === 6 ? "text-blue-500" : "text-grey-500"}`}>
                    {f.wd}
                  </span>
                  <span className="text-[14px] font-bold text-grey-800">{f.md}</span>
                </div>
                <div className={`overflow-hidden border-grey-200 ${vi === 0 ? "rounded-l-xl border-l" : ""} ${vi === visible.length - 1 ? "rounded-r-xl border-r" : ""} border-y`}>
                  {times.map((m, ti) => {
                    const key = slotKey(d, m);
                    return (
                      <div
                        key={m}
                        data-di={di}
                        data-ti={ti}
                        className={`h-[22px] md:h-6 ${vi > 0 ? "border-l border-l-grey-200" : ""} ${
                          ti > 0 ? (m % 60 === 0 ? "border-t border-t-grey-200" : "border-t border-dashed border-t-grey-100") : ""
                        } ${cellClass(key)} ${activeKey === key ? "outline-2 -outline-offset-2 outline-grey-900" : ""} ${editable ? "cursor-pointer" : "cursor-default"}`}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {footer}
    </div>
  );
}
