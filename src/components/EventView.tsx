"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import SlotGrid from "./SlotGrid";
import { BottomSheet, Button, Logo, Spinner, toast, ToastHost } from "./ui";
import { fmtDate, fmtDateLong, fmtTime, slotKey, timeSlots, type EventResponse } from "@/lib/types";
import { adminUrl, getAdminKey, setAdminKey } from "@/lib/admin";

type Me = { name: string; password: string };
type SaveState = "idle" | "saving" | "saved" | "error";

const LS = (id: string) => `buster-call:${id}`;

export default function EventView() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const [data, setData] = useState<EventResponse | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [mine, setMine] = useState<Set<string>>(new Set());
  const [tab, setTab] = useState<"mine" | "all">("mine");
  const [save, setSave] = useState<SaveState>("idle");
  const [active, setActive] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(() => !!search.get("new"));
  const [focusPerson, setFocusPerson] = useState<string | null>(null);
  const [adminKey, setAdminKeyState] = useState<string | null>(null);

  // 관리 토큰: ?k=로 들어오면 이 브라우저에 저장하고 주소창에서 지움
  useEffect(() => {
    const url = new URL(window.location.href);
    const k = url.searchParams.get("k");
    if (k) setAdminKey(id, k);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage(외부 저장소)에서 관리 토큰 읽기
    setAdminKeyState(getAdminKey(id));
    if (url.searchParams.get("edited")) toast("약속을 수정했어요");
    if (k || url.searchParams.get("edited")) {
      url.searchParams.delete("k");
      url.searchParams.delete("edited");
      window.history.replaceState(window.history.state, "", url.pathname + url.search);
    }
  }, [id]);

  const painting = useRef<{ mode: "add" | "remove"; base: Set<string> } | null>(null);
  const mineRef = useRef(mine);
  useEffect(() => {
    mineRef.current = mine;
  }, [mine]);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/events/${id}`, { cache: "no-store" });
    if (res.status === 404) return setNotFound(true);
    if (res.ok) setData(await res.json());
  }, [id]);

  // 최초 로드 + 5초마다 갱신
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 마운트 시 서버 데이터 가져오기
    load();
    const t = setInterval(() => {
      if (!painting.current && document.visibilityState === "visible") load();
    }, 5000);
    return () => clearInterval(t);
  }, [load]);

  const login = useCallback(
    async (name: string, password: string, silent = false) => {
      const res = await fetch(`/api/events/${id}/me`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login", name, password }),
      });
      const d = await res.json();
      if (!res.ok) {
        if (!silent) toast(d.error ?? "입장하지 못했어요");
        else localStorage.removeItem(LS(id));
        return false;
      }
      setMe({ name: d.name, password });
      setMine(new Set(d.slots));
      localStorage.setItem(LS(id), JSON.stringify({ name: d.name, password }));
      if (!silent) toast(d.isNew ? `${d.name}님, 가능한 시간을 칠해주세요` : `${d.name}님, 다시 오셨네요`);
      load();
      return true;
    },
    [id, load],
  );

  // 자동 로그인
  useEffect(() => {
    const raw = localStorage.getItem(LS(id));
    if (!raw) return;
    try {
      const s = JSON.parse(raw) as Me;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage(외부 저장소)에서 자동 로그인
      login(s.name, s.password, true);
    } catch {}
  }, [id, login]);

  const persist = useCallback(async () => {
    if (!me) return;
    setSave("saving");
    try {
      const res = await fetch(`/api/events/${id}/me`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save", name: me.name, password: me.password, slots: Array.from(mineRef.current) }),
      });
      if (!res.ok) throw new Error();
      setSave("saved");
      load();
    } catch {
      setSave("error");
      toast("저장하지 못했어요. 다시 시도해주세요");
    }
  }, [id, me, load]);

  const schedule = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(persist, 350);
  }, [persist]);

  async function logout() {
    localStorage.removeItem(LS(id));
    setMe(null);
    setMine(new Set());
    setSave("idle");
  }

  async function removeMe() {
    if (!me) return;
    await fetch(`/api/events/${id}/me`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", name: me.name, password: me.password }),
    });
    toast("내 응답을 삭제했어요");
    logout();
    load();
  }

  const ev = data?.event;
  const times = useMemo(() => (ev ? timeSlots(ev) : []), [ev]);

  // 다른 사람 데이터는 서버, 내 데이터는 로컬 최신값 사용
  const people = useMemo(() => {
    if (!data) return [];
    const list = data.people.map((p) => (me && p.name === me.name ? { ...p, slots: Array.from(mine) } : p));
    if (me && !list.some((p) => p.name === me.name)) list.push({ name: me.name, slots: Array.from(mine) });
    return list;
  }, [data, me, mine]);

  const avail = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const p of people) for (const s of p.slots) m.set(s, [...(m.get(s) ?? []), p.name]);
    return m;
  }, [people]);

  const total = people.length;
  const maxCount = useMemo(() => Math.max(0, ...Array.from(avail.values(), (v) => v.length)), [avail]);

  const best = useMemo(() => {
    if (!ev || maxCount === 0) return [];
    const runs: { date: string; from: number; to: number; names: string[] }[] = [];
    for (const d of ev.dates) {
      let cur: (typeof runs)[number] | null = null;
      for (const m of times) {
        const names = avail.get(slotKey(d, m)) ?? [];
        const sig = names.slice().sort().join("|");
        if (names.length === maxCount && cur && cur.names.slice().sort().join("|") === sig) {
          cur.to = m + ev.step;
        } else {
          if (cur) runs.push(cur);
          cur = names.length === maxCount ? { date: d, from: m, to: m + ev.step, names } : null;
        }
      }
      if (cur) runs.push(cur);
    }
    return runs.sort((a, b) => b.to - b.from - (a.to - a.from)).slice(0, 5);
  }, [ev, times, avail, maxCount]);

  if (notFound) return <NotFound />;
  if (!ev || !data)
    return (
      <div className="flex flex-1 items-center justify-center py-40 text-blue-500">
        <Spinner className="h-8 w-8" />
      </div>
    );

  const heat = (key: string) => {
    const names = avail.get(key) ?? [];
    if (focusPerson) return names.includes(focusPerson) ? "bg-blue-500" : "bg-white";
    const n = names.length;
    if (n === 0 || total === 0) return "bg-white";
    const r = n / total;
    if (n === total) return "bg-blue-600";
    if (r >= 0.75) return "bg-blue-400";
    if (r >= 0.5) return "bg-blue-300";
    if (r >= 0.25) return "bg-blue-200";
    return "bg-blue-100";
  };

  const activeNames = active ? (avail.get(active) ?? []) : [];
  const activeLabel = active
    ? (() => {
        const [d, m] = active.split("_");
        return `${fmtDateLong(d)} ${fmtTime(Number(m))} ~ ${fmtTime(Number(m) + ev.step)}`;
      })()
    : "";

  const dateSummary =
    ev.dates.length === 1
      ? fmtDateLong(ev.dates[0])
      : `${fmtDate(ev.dates[0]).md} ~ ${fmtDate(ev.dates[ev.dates.length - 1]).md} 중 ${ev.dates.length}일`;

  const minePanel = (
    <Panel
      title="내 가능한 시간"
      right={
        me && (
          <span className="text-[13px] font-medium text-grey-500">
            {save === "saving" ? "저장 중…" : save === "saved" ? "✓ 저장됨" : save === "error" ? "저장 실패" : ""}
          </span>
        )
      }
    >
      {me ? (
        <>
          <div className="mb-4 flex items-center justify-between rounded-2xl bg-grey-50 px-4 py-3">
            <span className="text-[15px] text-grey-700">
              <b className="text-grey-900">{me.name}</b>님으로 입력 중
            </span>
            <button className="text-[14px] font-medium text-grey-500 underline" onClick={logout}>
              다른 이름
            </button>
          </div>
          <p className="mb-3 text-[14px] text-grey-500">되는 시간을 꾹 눌러 드래그하세요. 칠한 곳을 다시 누르면 지워져요.</p>
          <SlotGrid
            dates={ev.dates}
            times={times}
            editable
            cellClass={(k) => (mine.has(k) ? "bg-blue-500" : "bg-white hover:bg-blue-50")}
            onPaintStart={(k) => {
              painting.current = { mode: mineRef.current.has(k) ? "remove" : "add", base: new Set(mineRef.current) };
            }}
            onPaint={(keys) => {
              const p = painting.current;
              if (!p) return;
              const next = new Set(p.base);
              for (const k of keys) {
                if (p.mode === "add") next.add(k);
                else next.delete(k);
              }
              setMine(next);
            }}
            onPaintEnd={() => {
              painting.current = null;
              schedule();
            }}
          />
          <div className="mt-4 flex gap-2">
            <Button
              variant="ghost"
              size="md"
              className="flex-1"
              onClick={() => {
                setMine(new Set());
                schedule();
              }}
            >
              전체 지우기
            </Button>
            <Button variant="ghost" size="md" className="flex-1" onClick={removeMe}>
              내 응답 삭제
            </Button>
          </div>
          <Button size="md" className="mt-2 w-full lg:hidden" onClick={() => setTab("all")}>
            모두의 시간 보기
          </Button>
        </>
      ) : (
        <LoginForm onSubmit={login} />
      )}
    </Panel>
  );

  const allPanel = (
    <Panel
      title="모두의 시간"
      right={<span className="text-[14px] font-semibold text-blue-500">{total}명 참여</span>}
    >
      {total === 0 ? (
        <Empty onShare={() => setShareOpen(true)} />
      ) : (
        <>
          <BestTimes best={best} maxCount={maxCount} total={total} step={ev.step} />

          <div className="no-scrollbar -mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1 pb-1">
            <Chip on={!focusPerson} onClick={() => setFocusPerson(null)}>
              전체
            </Chip>
            {people.map((p) => (
              <Chip key={p.name} on={focusPerson === p.name} onClick={() => setFocusPerson(focusPerson === p.name ? null : p.name)}>
                {p.name}
                {me?.name === p.name && <span className="ml-0.5 opacity-70">(나)</span>}
              </Chip>
            ))}
          </div>

          <SlotGrid
            dates={ev.dates}
            times={times}
            cellClass={heat}
            activeKey={active}
            onActivate={setActive}
          />

          <div className="mt-3 flex items-center justify-end gap-2 text-[12px] text-grey-500">
            <span>0/{total}</span>
            <div className="flex overflow-hidden rounded-md border border-grey-200">
              {["bg-white", "bg-blue-100", "bg-blue-200", "bg-blue-300", "bg-blue-400", "bg-blue-600"].map((c) => (
                <span key={c} className={`h-3.5 w-5 ${c}`} />
              ))}
            </div>
            <span>
              {total}/{total}
            </span>
          </div>

          <div className="mt-3 min-h-[92px] rounded-2xl bg-grey-50 p-4">
            {active ? (
              <>
                <p className="text-[14px] font-semibold text-grey-800">{activeLabel}</p>
                <p className="mt-2 text-[14px] leading-relaxed">
                  <span className="font-semibold text-blue-500">가능 {activeNames.length}</span>{" "}
                  <span className="text-grey-700">{activeNames.join(", ") || "-"}</span>
                </p>
                <p className="mt-1 text-[14px] leading-relaxed">
                  <span className="font-semibold text-grey-400">불가 {total - activeNames.length}</span>{" "}
                  <span className="text-grey-500">
                    {people
                      .map((p) => p.name)
                      .filter((n) => !activeNames.includes(n))
                      .join(", ") || "-"}
                  </span>
                </p>
              </>
            ) : (
              <p className="pt-5 text-center text-[14px] text-grey-500">칸을 누르면 누가 되는지 보여드려요</p>
            )}
          </div>
        </>
      )}
    </Panel>
  );

  return (
    <main className="mx-auto w-full max-w-[1080px] pb-16 md:px-6 md:py-8">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-white/90 px-5 backdrop-blur md:static md:mb-4 md:bg-transparent md:px-1">
        <Logo />
        <Link href="/" className="text-[14px] font-semibold text-grey-600 hover:text-grey-900">
          새 약속 만들기
        </Link>
      </header>

      <section className="bg-white px-5 pt-3 pb-6 md:mb-4 md:rounded-[28px] md:p-7">
        <p className="text-[14px] font-semibold text-blue-500">{dateSummary}</p>
        <h1 className="mt-1 text-[26px] leading-tight font-bold tracking-tight break-all text-grey-900 md:text-[30px]">{ev.title}</h1>
        <p className="mt-1.5 text-[15px] text-grey-500">
          {fmtTime(ev.startMin)} ~ {fmtTime(ev.endMin)} · {total}명 참여
        </p>
        <div className="mt-5 flex gap-2">
          <Button variant="secondary" size="md" className="flex-1 md:flex-none" onClick={() => setShareOpen(true)}>
            <ShareIcon /> 링크 공유하기
          </Button>
          {adminKey && (
            <Link href={`/e/${id}/edit`} className="flex-1 md:flex-none">
              <Button variant="ghost" size="md" className="w-full">
                <EditIcon /> 약속 수정
              </Button>
            </Link>
          )}
        </div>
      </section>

      {/* mobile tabs */}
      <div className="sticky top-14 z-20 bg-white px-5 pb-3 lg:hidden">
        <div className="flex rounded-2xl bg-grey-100 p-1">
          {(["mine", "all"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`h-11 flex-1 rounded-xl text-[15px] font-semibold transition-all ${
                tab === t ? "bg-white text-grey-900 shadow-[0_1px_4px_rgba(0,0,0,0.08)]" : "text-grey-500"
              }`}
            >
              {t === "mine" ? "내 시간 입력" : `모두의 시간${total ? ` ${total}` : ""}`}
            </button>
          ))}
        </div>
      </div>

      <div className="lg:hidden">{tab === "mine" ? minePanel : allPanel}</div>
      <div className="hidden gap-4 lg:grid lg:grid-cols-2 lg:items-start">
        {minePanel}
        {allPanel}
      </div>

      <ShareSheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title={ev.title}
        isNew={!!search.get("new")}
        manageUrl={adminKey ? adminUrl(id, adminKey) : null}
      />
      <ToastHost />
    </main>
  );
}

function Panel({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="bg-white px-5 pt-2 pb-8 md:rounded-[28px] md:p-7">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-[20px] font-bold text-grey-900">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`press h-9 shrink-0 rounded-full px-3.5 text-[14px] font-semibold whitespace-nowrap ${
        on ? "bg-grey-800 text-white" : "bg-grey-100 text-grey-700 hover:bg-grey-200"
      }`}
    >
      {children}
    </button>
  );
}

function LoginForm({ onSubmit }: { onSubmit: (name: string, pw: string) => Promise<boolean> }) {
  const [name, setName] = useState("");
  const [pw, setPw] = useState("");
  const [loading, setLoading] = useState(false);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim()) return toast("이름을 입력해주세요");
        setLoading(true);
        await onSubmit(name.trim(), pw);
        setLoading(false);
      }}
    >
      <p className="mb-2 text-[15px] leading-relaxed text-grey-600">
        이름만 적으면 바로 시작할 수 있어요.
        <br />
        비밀번호는 나중에 수정할 때만 필요해요. <span className="text-grey-400">(선택)</span>
      </p>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={20}
        placeholder="이름"
        autoComplete="nickname"
        className="h-14 rounded-2xl bg-grey-100 px-4 text-[17px] font-medium outline-none placeholder:text-grey-400 focus:bg-white focus:ring-2 focus:ring-blue-500"
      />
      <input
        value={pw}
        onChange={(e) => setPw(e.target.value)}
        type="password"
        placeholder="비밀번호 (선택)"
        autoComplete="current-password"
        className="h-14 rounded-2xl bg-grey-100 px-4 text-[17px] font-medium outline-none placeholder:text-grey-400 focus:bg-white focus:ring-2 focus:ring-blue-500"
      />
      <Button type="submit" className="mt-2" loading={loading}>
        시작하기
      </Button>
    </form>
  );
}

function BestTimes({
  best,
  maxCount,
  total,
  step,
}: {
  best: { date: string; from: number; to: number; names: string[] }[];
  maxCount: number;
  total: number;
  step: number;
}) {
  if (best.length === 0) return null;
  const everyone = maxCount === total;
  return (
    <div className="mb-5 rounded-3xl bg-blue-50 p-5">
      <p className="text-[14px] font-semibold text-blue-600">{everyone ? "🎉 모두 되는 시간이 있어요" : `가장 많이 되는 시간 · ${total}명 중 ${maxCount}명`}</p>
      <ul className="mt-3 flex flex-col gap-2.5">
        {best.map((b) => (
          <li key={`${b.date}-${b.from}`} className="flex flex-col">
            <span className="text-[16px] font-bold text-grey-900">
              {fmtDateLong(b.date)} {fmtTime(b.from)} ~ {fmtTime(b.to)}
              <span className="ml-1.5 text-[13px] font-medium text-grey-500">{(b.to - b.from) / 60 >= 1 ? `${(b.to - b.from) / 60}시간` : `${step}분`}</span>
            </span>
            {!everyone && <span className="text-[13px] text-grey-600">{b.names.join(", ")}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Empty({ onShare }: { onShare: () => void }) {
  return (
    <div className="flex flex-col items-center rounded-3xl bg-grey-50 px-6 py-12 text-center">
      <span className="text-[40px]">📮</span>
      <p className="mt-3 text-[17px] font-bold text-grey-900">아직 아무도 응답하지 않았어요</p>
      <p className="mt-1 text-[15px] text-grey-500">링크를 보내서 친구들을 불러보세요</p>
      <Button variant="secondary" size="md" className="mt-5" onClick={onShare}>
        링크 공유하기
      </Button>
    </div>
  );
}

function ShareSheet({
  open,
  onClose,
  title,
  isNew,
  manageUrl,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  isNew: boolean;
  manageUrl: string | null;
}) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- window.location은 클라이언트에서만 읽을 수 있음
    setUrl(window.location.origin + window.location.pathname);
  }, [open]);

  async function copy(text = url, done = "링크를 복사했어요") {
    try {
      await navigator.clipboard.writeText(text);
      toast(done);
    } catch {
      toast("복사하지 못했어요. 직접 선택해서 복사해주세요");
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: `${title} · 버스터콜`, text: `[${title}] 되는 시간 알려주세요!`, url });
        return;
      } catch {
        return;
      }
    }
    copy();
  }

  return (
    <BottomSheet open={open} onClose={onClose}>
      <p className="text-[22px] leading-snug font-bold text-grey-900">
        {isNew ? (
          <>
            약속을 만들었어요!
            <br />
            링크를 공유해볼까요?
          </>
        ) : (
          "링크 공유하기"
        )}
      </p>
      <p className="mt-2 text-[15px] text-grey-600">링크를 받은 사람은 로그인 없이 바로 시간을 입력할 수 있어요.</p>
      <div className="mt-5 flex items-center gap-2 rounded-2xl bg-grey-100 p-2 pl-4">
        <span className="flex-1 truncate text-[15px] font-medium text-grey-700">{url.replace(/^https?:\/\//, "")}</span>
        <Button size="sm" variant="secondary" onClick={() => copy()}>
          복사
        </Button>
      </div>
      {manageUrl && (
        <div className="mt-4 rounded-2xl border border-grey-200 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-semibold text-grey-800">관리 링크 (나만 보관)</p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-grey-500">다른 기기에서 약속을 수정·삭제할 때 필요해요. 공유하지 마세요.</p>
            </div>
            <Button size="sm" variant="ghost" className="shrink-0" onClick={() => copy(manageUrl, "관리 링크를 복사했어요")}>
              복사
            </Button>
          </div>
        </div>
      )}
      <div className="mt-6 flex gap-2">
        <Button variant="ghost" className="flex-1" onClick={onClose}>
          닫기
        </Button>
        <Button className="flex-[2]" onClick={share}>
          공유하기
        </Button>
      </div>
    </BottomSheet>
  );
}

function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-32 text-center">
      <span className="text-[48px]">🔍</span>
      <h1 className="mt-4 text-[22px] font-bold text-grey-900">약속을 찾을 수 없어요</h1>
      <p className="mt-2 text-[15px] text-grey-500">링크가 잘못되었거나 기간이 지나 삭제되었어요.</p>
      <Link href="/" className="mt-8">
        <Button>새 약속 만들기</Button>
      </Link>
    </main>
  );
}

function EditIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

