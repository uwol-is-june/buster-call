import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://buster-call.vercel.app"),
  title: "버스터콜 · 모두 되는 시간 찾기",
  description: "링크 하나로 모두가 되는 시간을 찾아요. 로그인 없이 가능한 시간만 칠하면 끝.",
  openGraph: {
    title: "버스터콜 · 모두 되는 시간 찾기",
    description: "링크 하나로 모두가 되는 시간을 찾아요. 로그인 없이 가능한 시간만 칠하면 끝.",
    siteName: "버스터콜",
    locale: "ko_KR",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <head>
        <link
          rel="stylesheet"
          as="style"
          crossOrigin="anonymous"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
