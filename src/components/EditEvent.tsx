"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import CreateForm from "./CreateForm";
import { Button, Logo, Spinner } from "./ui";
import { getAdminKey } from "@/lib/admin";
import type { EventResponse } from "@/lib/types";

type State = { status: "loading" } | { status: "notfound" } | { status: "noauth" } | { status: "ready"; data: EventResponse; key: string };

export default function EditEvent() {
  const { id } = useParams<{ id: string }>();
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    const key = getAdminKey(id);
    let alive = true;
    (async () => {
      const res = await fetch(`/api/events/${id}`, { cache: "no-store" });
      if (!alive) return;
      if (!res.ok) return setState({ status: "notfound" });
      if (!key) return setState({ status: "noauth" });
      setState({ status: "ready", data: await res.json(), key });
    })();
    return () => {
      alive = false;
    };
  }, [id]);

  return (
    <main className="mx-auto w-full max-w-[520px] md:py-12">
      <div className="bg-white px-5 pt-4 pb-6 md:rounded-[32px] md:px-8 md:pt-7 md:pb-8 md:shadow-[0_8px_40px_rgba(0,27,55,0.08)]">
        <header className="flex h-12 items-center justify-between">
          <Logo />
          <Link href={`/e/${id}`} className="text-[14px] font-semibold text-grey-600 hover:text-grey-900">
            돌아가기
          </Link>
        </header>

        {state.status === "loading" && (
          <div className="flex items-center justify-center py-40 text-blue-500">
            <Spinner className="h-8 w-8" />
          </div>
        )}

        {(state.status === "notfound" || state.status === "noauth") && (
          <div className="flex flex-col items-center px-2 py-24 text-center">
            <span className="text-[44px]">{state.status === "notfound" ? "🔍" : "🔒"}</span>
            <h1 className="mt-4 text-[22px] font-bold text-grey-900">
              {state.status === "notfound" ? "약속을 찾을 수 없어요" : "약속을 만든 사람만 수정할 수 있어요"}
            </h1>
            <p className="mt-2 text-[15px] leading-relaxed text-grey-500">
              {state.status === "notfound"
                ? "링크가 잘못되었거나 기간이 지나 삭제되었어요."
                : "약속을 만든 브라우저에서 열거나, 관리 링크로 들어와 주세요."}
            </p>
            <Link href={state.status === "notfound" ? "/" : `/e/${id}`} className="mt-8">
              <Button>{state.status === "notfound" ? "새 약속 만들기" : "약속으로 돌아가기"}</Button>
            </Link>
          </div>
        )}

        {state.status === "ready" && (
          <>
            <div className="mt-6 mb-10">
              <h1 className="text-[28px] leading-[1.35] font-bold tracking-tight text-grey-900">약속 수정</h1>
              <p className="mt-3 text-[16px] leading-relaxed text-grey-600">
                날짜를 더하면 기존 응답은 그대로 남아요.
                <br />
                빠진 날짜·시간에 칠한 응답만 지워져요.
              </p>
            </div>
            <CreateForm
              edit={{
                eventId: id,
                adminKey: state.key,
                initial: state.data.event,
                people: state.data.people,
              }}
            />
          </>
        )}
      </div>
    </main>
  );
}
