"use client";

import { COMPANIES, STAFF, signalOf } from "@/lib/sample";
import { CompanyCard, PageTitle } from "@/components/ui";

const OVERLOAD = 6; // 과부하 기준선 (PRD F5)

// 화면 ④ 관리자 대시보드 (2단계: 뼈대만. 담당자 변경·재배정은 4단계)
export default function AdminPage() {
  const staff = STAFF.filter((s) => s.role === "staff");
  const max = Math.max(OVERLOAD + 2, ...staff.map((s) => COMPANIES.filter((c) => c.ownerId === s.id).length));
  const count = (sig: "red" | "yellow" | "green") => COMPANIES.filter((c) => signalOf(c.daysAgo) === sig).length;
  const risky = COMPANIES.filter((c) => signalOf(c.daysAgo) === "red");

  return (
    <div>
      <PageTitle title="지사화 고객사 현황" sub="담당자별 업무량과 위험 고객사를 한눈에" />

      <div className="mb-6 grid grid-cols-3 gap-3">
        {(
          [
            ["🟢", "green"],
            ["🟡", "yellow"],
            ["🔴", "red"],
          ] as const
        ).map(([emoji, key]) => (
          <div key={key} className="rounded-xl border border-navy-100 bg-white p-3 text-center">
            <div className="text-xl">{emoji}</div>
            <div className="text-2xl font-bold text-navy-900">{count(key)}</div>
          </div>
        ))}
      </div>

      <section className="rounded-xl border border-navy-100 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-navy-900">담당자별 업무량 (기준선 {OVERLOAD}곳)</h2>
        <ul className="space-y-3">
          {staff.map((s) => {
            const mine = COMPANIES.filter((c) => c.ownerId === s.id);
            const reds = mine.filter((c) => signalOf(c.daysAgo) === "red").length;
            const over = mine.length > OVERLOAD;
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-2">
                <span className="w-24 shrink-0 text-sm font-medium">{s.name}</span>
                <div className="relative h-6 min-w-32 flex-1 rounded bg-navy-50">
                  <div
                    className={`h-6 rounded ${over ? "bg-rose-500" : "bg-navy-600"}`}
                    style={{ width: `${(mine.length / max) * 100}%` }}
                  />
                  <div className="absolute inset-y-0 border-l-2 border-dashed border-rose-400" style={{ left: `${(OVERLOAD / max) * 100}%` }} />
                </div>
                <span className="w-20 text-right text-sm text-slate-600">
                  {mine.length}곳 · 🔴{reds}
                </span>
                <button disabled className="rounded-lg border border-navy-100 px-2.5 py-1 text-xs text-navy-700 opacity-50">
                  담당자 변경
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-6">
        <h2 className="mb-3 text-sm font-semibold text-navy-900">위험 고객사 (15일 이상 기록 없음)</h2>
        <ul className="grid gap-3 md:grid-cols-2">
          {risky.map((c) => (
            <li key={c.id}>
              <CompanyCard company={c} />
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6 rounded-xl border border-navy-100 bg-white p-4">
        <h2 className="text-sm font-semibold text-navy-900">최근 인수인계</h2>
        <p className="mt-2 text-sm text-slate-500">아직 인수인계가 없어요.</p>
      </section>
    </div>
  );
}
