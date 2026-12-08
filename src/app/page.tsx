import { Suspense } from "react";
import CreateForm from "@/components/CreateForm";
import { Logo } from "@/components/ui";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-[520px] md:py-12">
      <div className="bg-white px-5 pt-4 pb-6 md:rounded-[32px] md:px-8 md:pt-7 md:pb-8 md:shadow-[0_8px_40px_rgba(0,27,55,0.08)]">
        <header className="flex h-12 items-center">
          <Logo />
        </header>

        <div className="mt-6 mb-10">
          <h1 className="text-[28px] leading-[1.35] font-bold tracking-tight text-grey-900">
            모두 되는 시간,
            <br />
            <span className="text-blue-500">한 번에</span> 찾아드릴게요
          </h1>
          <p className="mt-3 text-[16px] leading-relaxed text-grey-600">
            날짜를 고르고 링크를 공유하면 끝.
            <br />
            로그인 없이 가능한 시간만 칠하면 돼요.
          </p>
        </div>

        <Suspense fallback={<div className="h-[640px]" />}>
          <CreateForm />
        </Suspense>
      </div>
      <p className="hidden py-6 text-center text-[13px] text-grey-500 md:block">버스터콜 · 약속 시간 정하기</p>
    </main>
  );
}
