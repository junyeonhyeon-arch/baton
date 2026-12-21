import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import Header from "@/components/Header";
import "./globals.css";

export const metadata: Metadata = {
  title: "바통 Baton · 고객사 인수인계 보드",
  description: "평소에 남긴 기록이 그대로 인수인계가 되는 고객사 이력 보드 (학생 제안용 콘셉트)",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <Suspense fallback={<div className="h-14 border-b border-navy-100 bg-white" />}>
          <Header />
        </Suspense>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
        <footer className="border-t border-navy-100 py-4 text-center text-[11px] text-slate-400">
          학생 제안용 콘셉트이며 KOTRA와 관련 없음 · 등장하는 인물과 회사는 모두 가상입니다
        </footer>
      </body>
    </html>
  );
}
