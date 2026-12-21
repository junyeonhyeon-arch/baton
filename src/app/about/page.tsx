"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n";
import type { MsgKey } from "@/lib/i18n/ko";

// 화면 ⑤ 소개 (문제와 근거) — 발표 첫 30초에 사용
const FACTS: { big: string | MsgKey; label: MsgKey; src: MsgKey; href: string }[] = [
  { big: "22.8%", label: "ab_fact1", src: "ab_fact1Src", href: "https://www.dailian.co.kr/news/view/1696406" },
  { big: "ab_fact2Big", label: "ab_fact2", src: "ab_fact2Src", href: "https://www.dailian.co.kr/news/view/1696406" },
  { big: "70.3%", label: "ab_fact3", src: "ab_fact3Src", href: "https://biz.heraldcorp.com/article/10879858" },
];

export default function AboutPage() {
  const t = useT();
  return (
    <div className="mx-auto max-w-2xl">
      <p className="text-center text-xl font-bold leading-relaxed text-navy-900 sm:text-2xl">
        {t("ab_hook1")}
        <br />
        {t("ab_hook2")}
      </p>

      <ul className="mt-8 grid gap-3 sm:grid-cols-3">
        {FACTS.map((f) => (
          <li key={f.label} className="rounded-xl border border-navy-100 bg-white p-4">
            <div className="text-3xl font-bold text-navy-700">{t.any(f.big)}</div>
            <p className="mt-1 text-sm text-slate-700">{t(f.label)}</p>
            <a href={f.href} target="_blank" rel="noreferrer" className="mt-2 block text-xs text-slate-400 underline">
              {t(f.src)}
            </a>
          </li>
        ))}
      </ul>

      <section className="mt-8 rounded-xl bg-navy-900 p-5 text-white">
        <h2 className="font-semibold">{t("ab_howTitle")}</h2>
        <ol className="mt-2 list-decimal space-y-1 ps-5 text-sm text-navy-100">
          <li>{t("ab_how1")}</li>
          <li>{t("ab_how2")}</li>
          <li>{t("ab_how3")}</li>
        </ol>
      </section>

      <div className="mt-8 text-center">
        <Link href="/" className="inline-block rounded-xl bg-navy-700 px-6 py-3 font-semibold text-white hover:bg-navy-900">
          {t("ab_cta")}
        </Link>
        <p className="mt-3 text-sm text-slate-500">{t("ab_codeNote")}</p>
        <p className="mt-2 text-sm">
          <a href="https://baton-black.vercel.app" className="text-navy-600 underline">
            {t("ab_demo")}
          </a>
        </p>
        <p className="mt-4 text-xs text-slate-400">{t("ab_langNote")}</p>
      </div>
    </div>
  );
}
