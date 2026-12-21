"use client";

import { LangSync, useT } from "@/lib/i18n";

// 모든 화면 아래의 면책 문구 (고른 언어로) + <html lang dir> 맞추기
export default function Footer() {
  const t = useT();
  return (
    <footer className="border-t border-navy-100 py-4 text-center text-[11px] text-slate-400">
      <LangSync />
      {t("disclaimer")}
    </footer>
  );
}
