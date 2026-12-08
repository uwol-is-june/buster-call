"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BottomSheet, Button, toast, ToastHost } from "./ui";
import { fmtTimeShort, slotKey, type Person } from "@/lib/types";
import { clearAdminKey, setAdminKey } from "@/lib/admin";

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function todayIso() {
  return iso(new Date());
}

type EditProps = {
  eventId: string;
  adminKey: string;
  initial: { title: string; dates: string[]; startMin: number; endMin: number };
  people: Person[];
};

export default function CreateForm({ edit }: { edit?: EditProps }) {
  const router = useRouter();
  const [title, setTitle] = useState(edit?.initial.title ?? "");
  const [selected, setSelected] = useState<Set<string>>(() => new Set(edit?.initial.dates));
  const [startMin, setStartMin] = useState(edit?.initial.startMin ?? 9 * 60);
  const [endMin, setEndMin] = useState(edit?.initial.endMin ?? 22 * 60);
  const [loading, setLoading] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const search = useSearchParams();

  useEffect(() => {
    if (!edit && search.get("deleted")) {
      toast("약속을 삭제했어요");
      router.replace("/");
    }
  }, [edit, search, router]);

  const canSubmit = title.trim().length > 0 && selected.size > 0 && startMin < endMin;

  // 수정 시 사라지는 칸에 응답한 사람 수
  const affected = useMemo(() => {
    if (!edit) return 0;
    const valid = new Set<string>();
    for (const d of selected) for (let m = startMin; m < endMin; m += 30) valid.add(slotKey(d, m));
    return edit.people.filter((p) => p.slots.some((s) => !valid.has(s))).length;
  }, [edit, selected, startMin, endMin]);

  async function submit() {
    if (!title.trim()) return toast("약속 이름을 입력해주세요");
    if (selected.size === 0) return toast("날짜를 하나 이상 골라주세요");
    if (startMin >= endMin) return toast("끝나는 시간이 시작 시간보다 늦어야 해요");
    setLoading(true);
    try {
      const payload = JSON.stringify({ title, dates: Array.from(selected), startMin, endMin });
      if (edit) {
        const res = await fetch(`/api/events/${edit.eventId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "x-admin-key": edit.adminKey },
          body: payload,
        });
        const data = await res.json();
        if (res.status === 403) clearAdminKey(edit.eventId);
        if (!res.ok) throw new Error(data.error ?? "수정하지 못했어요");
        router.push(`/e/${edit.eventId}?edited=1`);
        return;
      }
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "만들지 못했어요");
      if (data.adminKey) setAdminKey(data.id, data.adminKey);
      router.push(`/e/${data.id}?new=1`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "잠시 후 다시 시도해주세요");
      setLoading(false);
    }
  }

  async function remove() {
    if (!edit) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/events/${edit.eventId}`, { method: "DELETE", headers: { "x-admin-key": edit.adminKey } });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "삭제하지 못했어요");
      clearAdminKey(edit.eventId);
      try {
        localStorage.removeItem(`buster-call:${edit.eventId}`);
      } catch {}
      router.replace("/?deleted=1");
    } catch (e) {
      toast(e instanceof Error ? e.message : "잠시 후 다시 시도해주세요");
      setDeleting(false);
      setDeleteOpen(false);
    }
  }

  return (
    <>
      <div className="flex flex-col gap-9">
        <section>
          <Label>약속 이름</Label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={60}
            placeholder="예) 12월 팀 회식, 스터디 정기모임"
            className="h-14 w-full rounded-2xl bg-grey-100 px-4 text-[17px] font-medium text-grey-900 outline-none placeholder:text-grey-400 focus:bg-white focus:ring-2 focus:ring-blue-500"
          />
        </section>

        <section>
          <div className="mb-3 flex items-end justify-between">
            <Label className="mb-0">날짜</Label>
            <span className="text-[14px] font-medium text-grey-500">
              {selected.size > 0 ? (
                <>
                  <b className="text-blue-500">{selected.size}일</b> 선택됨
                  <button className="ml-2 text-grey-500 underline" onClick={() => setSelected(new Set())}>
                    초기화
                  </button>
                </>
              ) : (
                "드래그해서 여러 날을 골라요"
              )}
            </span>
          </div>
          <Calendar selected={selected} onChange={setSelected} initialMonth={edit?.initial.dates[0]} />
        </section>

        <section>
          <Label>시간대</Label>
          <div className="flex items-center gap-2">
            <TimeSelect value={startMin} onChange={setStartMin} min={0} max={23 * 60 + 30} />
            <span className="px-1 text-grey-500">~</span>
            <TimeSelect value={endMin} onChange={setEndMin} min={30} max={24 * 60} />
          </div>
          <p className="mt-2.5 text-[13px] text-grey-500">30분 단위로 나눠서 받아요</p>
        </section>

        {edit && (
          <section>
            <Button variant="danger" size="md" className="w-full" onClick={() => setDeleteOpen(true)}>
              약속 삭제
            </Button>
          </section>
        )}
      </div>

      <div className="h-28 md:h-8" />
      <div className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-white via-white to-white/0 px-5 pt-6 pb-[max(16px,env(safe-area-inset-bottom))] md:static md:bg-none md:p-0">
        {edit && affected > 0 && (
          <p className="mb-3 rounded-2xl bg-[#fff4e5] px-4 py-3 text-[14px] leading-relaxed text-[#b25e00]">
            빠진 날짜·시간에 칠한 응답이 있어요. 저장하면 <b>{affected}명</b>의 해당 시간이 지워져요.
          </p>
        )}
        <Button className="w-full" onClick={submit} loading={loading} disabled={!canSubmit}>
          {edit ? "수정 완료" : "약속 만들기"}
        </Button>
      </div>
      {edit && (
        <BottomSheet open={deleteOpen} onClose={() => !deleting && setDeleteOpen(false)}>
          <p className="text-[22px] leading-snug font-bold text-grey-900">약속을 삭제할까요?</p>
          <p className="mt-2 text-[15px] text-grey-600">
            {edit.people.length > 0 ? `${edit.people.length}명의 응답도 함께 사라지고, ` : ""}되돌릴 수 없어요.
          </p>
          <div className="mt-6 flex gap-2">
            <Button variant="ghost" className="flex-1" onClick={() => setDeleteOpen(false)} disabled={deleting}>
              취소
            </Button>
            <Button variant="danger" className="flex-1" onClick={remove} loading={deleting}>
              삭제하기
            </Button>
          </div>
        </BottomSheet>
      )}
      <ToastHost />
    </>
  );
}

function Label({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <h2 className={`mb-3 text-[15px] font-semibold text-grey-700 ${className}`}>{children}</h2>;
}

function TimeSelect({ value, onChange, min, max }: { value: number; onChange: (v: number) => void; min: number; max: number }) {
  const options = useMemo(() => {
    const o: number[] = [];
    for (let m = min; m <= max; m += 30) o.push(m);
    return o;
  }, [min, max]);
  return (
    <div className="relative flex-1">
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-14 w-full appearance-none rounded-2xl bg-grey-100 px-4 text-[17px] font-semibold text-grey-900 outline-none focus:ring-2 focus:ring-blue-500"
      >
        {options.map((m) => (
          <option key={m} value={m}>
            {m === 24 * 60 ? "24:00" : fmtTimeShort(m)}
          </option>
        ))}
      </select>
      <svg className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-grey-500" width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

function Calendar({ selected, onChange, initialMonth }: { selected: Set<string>; onChange: (s: Set<string>) => void; initialMonth?: string }) {
  const today = todayIso();
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    if (initialMonth && initialMonth > todayIso()) {
      const [y, m] = initialMonth.split("-").map(Number);
      return new Date(y, m - 1, 1);
    }
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const drag = useRef<{ mode: "add" | "remove"; base: Set<string>; touched: Set<string> } | null>(null);

  const cells = useMemo(() => {
    const first = cursor.getDay();
    const days = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    const out: (string | null)[] = Array(first).fill(null);
    for (let i = 1; i <= days; i++) out.push(iso(new Date(cursor.getFullYear(), cursor.getMonth(), i)));
    while (out.length % 7) out.push(null);
    return out;
  }, [cursor]);

  const thisMonth = new Date();
  const isCurrentMonth = cursor.getFullYear() === thisMonth.getFullYear() && cursor.getMonth() === thisMonth.getMonth();

  function apply(d: string) {
    const st = drag.current;
    if (!st || st.touched.has(d)) return;
    st.touched.add(d);
    const next = new Set(st.base);
    for (const t of st.touched) {
      if (st.mode === "add") next.add(t);
      else next.delete(t);
    }
    onChange(next);
  }

  function dateFromPoint(x: number, y: number) {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const d = el?.closest<HTMLElement>("[data-date]")?.dataset.date;
    return d && d >= today ? d : null;
  }

  return (
    <div className="rounded-3xl border border-grey-200 p-4 md:p-5">
      <div className="mb-3 flex items-center justify-between px-1">
        <button
          className="press flex h-9 w-9 items-center justify-center rounded-full text-grey-600 hover:bg-grey-100 disabled:opacity-30"
          disabled={isCurrentMonth}
          onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
          aria-label="이전 달"
        >
          <Chevron dir="left" />
        </button>
        <span className="text-[17px] font-bold">
          {cursor.getFullYear()}년 {cursor.getMonth() + 1}월
        </span>
        <button
          className="press flex h-9 w-9 items-center justify-center rounded-full text-grey-600 hover:bg-grey-100"
          onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
          aria-label="다음 달"
        >
          <Chevron dir="right" />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center">
        {WEEK.map((w, i) => (
          <div key={w} className={`pb-2 text-[13px] font-medium ${i === 0 ? "text-red-500" : i === 6 ? "text-blue-500" : "text-grey-500"}`}>
            {w}
          </div>
        ))}
      </div>
      <div
        className="grid touch-none grid-cols-7 gap-y-1 select-none"
        onPointerDown={(e) => {
          const d = dateFromPoint(e.clientX, e.clientY);
          if (!d) return;
          (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
          drag.current = { mode: selected.has(d) ? "remove" : "add", base: new Set(selected), touched: new Set() };
          apply(d);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const d = dateFromPoint(e.clientX, e.clientY);
          if (d) apply(d);
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onPointerLeave={() => (drag.current = null)}
      >
        {cells.map((d, i) => {
          if (!d) return <div key={`x${i}`} />;
          const past = d < today;
          const on = selected.has(d);
          const prevOn = i % 7 !== 0 && cells[i - 1] && selected.has(cells[i - 1]!);
          const nextOn = i % 7 !== 6 && cells[i + 1] && selected.has(cells[i + 1]!);
          const dow = i % 7;
          return (
            <div key={d} data-date={past ? undefined : d} className="relative flex h-11 items-center justify-center">
              {on && (
                <div
                  className={`absolute inset-y-0.5 bg-blue-50 ${prevOn ? "left-0" : "left-1/2"} ${nextOn ? "right-0" : "right-1/2"}`}
                />
              )}
              <div
                className={`relative flex h-10 w-10 items-center justify-center rounded-full text-[16px] font-semibold transition-colors ${
                  past
                    ? "text-grey-300"
                    : on
                      ? "bg-blue-500 text-white"
                      : d === today
                        ? "text-blue-500 ring-1 ring-blue-200 ring-inset hover:bg-grey-100"
                        : dow === 0
                          ? "text-red-500 hover:bg-grey-100"
                          : "text-grey-800 hover:bg-grey-100"
                } ${past ? "" : "cursor-pointer"}`}
              >
                {Number(d.slice(8))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <path
        d={dir === "left" ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"}
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
