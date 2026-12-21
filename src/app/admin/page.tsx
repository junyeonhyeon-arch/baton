"use client";

import { fetchCompanies, fetchStaff } from "@/lib/data";
import { useLoad } from "@/lib/useLoad";
import { useCurrentUserId } from "@/lib/currentUser";
import { signalOf, type Signal } from "@/lib/types";
import { CompanyCard, Empty, ErrorBox, Loading, NeedUser, PageTitle } from "@/components/ui";

const OVERLOAD = 6; // 과부하 기준선 (PRD F5)

// 화면 ④ 관리자 대시보드 (3단계: 데이터 연결. 담당자 변경·재배정은 4단계)
export default function AdminPage() {
  const userId = useCurrentUserId();
  const { data, error, loading, reload } = useLoad(
    () => Promise.all([fetchStaff(), fetchCompanies()]).then(([staff, companies]) => ({ staff, companies })),
    "admin",
  );

  if (userId === null) return <NeedUser />;
  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox message="대시보드를 불러오지 못했어요." onRetry={reload} />;

  const { companies } = data;
  const staff = data.staff.filter((s) => s.role === "staff");
  const ownedBy = (id: number) => companies.filter((c) => c.ownerId === id);
  const max = Math.max(OVERLOAD + 2, ...staff.map((s) => ownedBy(s.id).length));
  const count = (sig: Signal) => companies.filter((c) => signalOf(c.daysAgo) === sig).length;
  const risky = companies.filter((c) => signalOf(c.daysAgo) === "red").sort((a, b) => b.daysAgo - a.daysAgo);

  if (companies.length === 0) return <Empty>아직 고객사가 없어요. 시연 데이터를 초기화해 주세요.</Empty>;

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
            const mine = ownedBy(s.id);
            const reds = mine.filter((c) => signalOf(c.daysAgo) === "red").length;
            const over = mine.length > OVERLOAD;
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-2">
                <span className="w-24 shrink-0 text-sm font-medium">
                  {s.name}
                  {s.status === "leaving" && <span className="ml-1 text-xs text-rose-600">퇴사 예정</span>}
                </span>
                <div className="relative h-6 min-w-32 flex-1 rounded bg-navy-50">
                  <div
                    className={`h-6 rounded transition-all duration-500 ${over ? "bg-rose-500" : "bg-navy-600"}`}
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
        {risky.length === 0 ? (
          <Empty>위험 고객사가 없어요.</Empty>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {risky.map((c) => (
              <li key={c.id}>
                <CompanyCard company={c} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6 rounded-xl border border-navy-100 bg-white p-4">
        <h2 className="text-sm font-semibold text-navy-900">최근 인수인계</h2>
        <p className="mt-2 text-sm text-slate-500">아직 인수인계가 없어요.</p>
      </section>
    </div>
  );
}
