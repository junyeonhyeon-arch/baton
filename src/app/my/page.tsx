"use client";

import { fetchCompanies, fetchStaff } from "@/lib/data";
import { useLoad } from "@/lib/useLoad";
import { useCurrentUserId } from "@/lib/currentUser";
import { SIGNAL_ORDER, signalOf, type Signal } from "@/lib/types";
import { CompanyCard, Empty, ErrorBox, Loading, NeedUser, PageTitle } from "@/components/ui";

// 화면 ② 내 고객사 목록
export default function MyCompaniesPage() {
  const userId = useCurrentUserId();
  const { data, error, loading, reload } = useLoad(
    () => Promise.all([fetchStaff(), fetchCompanies()]).then(([staff, companies]) => ({ staff, companies })),
    "my",
  );

  if (userId === null) return <NeedUser />;
  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox message="고객사를 불러오지 못했어요. 잠시 후 다시 시도해 주세요." onRetry={reload} />;

  const user = data.staff.find((s) => s.id === userId);
  if (!user) return <NeedUser />;

  // 새로 받은 고객사 먼저, 그다음 빨강 → 노랑 → 초록
  const mine = data.companies
    .filter((c) => c.ownerId === user.id)
    .sort(
      (a, b) =>
        Number(b.isNewHandover) - Number(a.isNewHandover) ||
        SIGNAL_ORDER[signalOf(a.daysAgo)] - SIGNAL_ORDER[signalOf(b.daysAgo)] ||
        b.daysAgo - a.daysAgo,
    );
  const count = (s: Signal) => mine.filter((c) => signalOf(c.daysAgo) === s).length;

  return (
    <div>
      <PageTitle title={`${user.name} 님의 고객사 ${mine.length}곳`} sub="급한 고객사(빨강)부터 보여 드려요" />
      <div className="mb-4 flex gap-4 text-sm">
        <span>🔴 {count("red")}</span>
        <span>🟡 {count("yellow")}</span>
        <span>🟢 {count("green")}</span>
      </div>

      {mine.length === 0 ? (
        <Empty>아직 맡은 고객사가 없어요. 관리자에게 배정을 요청하세요.</Empty>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {mine.map((c) => (
            <li key={c.id}>
              <CompanyCard company={c} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
