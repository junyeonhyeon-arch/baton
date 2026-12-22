"use client";

import { useEffect, useState } from "react";
import { clearFlash, peekFlash } from "@/lib/flash";
import { fetchCompanies, fetchStaff } from "@/lib/data";
import { useLoad } from "@/lib/useLoad";
import { useCurrentUserId } from "@/lib/currentUser";
import { SIGNAL_EMOJI, SIGNAL_ORDER, STAGES, signalOf, type Signal, type Stage } from "@/lib/types";
import { CompanyCard, Empty, ErrorBox, Loading, NeedUser, PageTitle } from "@/components/ui";

// 화면 ② 내 고객사 목록
export default function MyCompaniesPage() {
  const userId = useCurrentUserId();
  const { data, error, loading, reload } = useLoad(
    () => Promise.all([fetchStaff(), fetchCompanies()]).then(([staff, companies]) => ({ staff, companies })),
    "my",
  );
  // N3 검색·필터
  const [query, setQuery] = useState("");
  const [signal, setSignal] = useState<Signal | null>(null);
  const [stage, setStage] = useState<Stage | "">("");
  // /admin에서 돌려보내졌을 때의 안내 (한 번만 보여 줌)
  const [flash, setFlashText] = useState<string | null>(() => peekFlash());
  useEffect(() => {
    if (flash) clearFlash();
  }, [flash]);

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
  const q = query.trim().toLowerCase();
  const shown = mine.filter(
    (c) =>
      (!q || `${c.name} ${c.product} ${c.stage} ${c.nextAction} ${c.caution}`.toLowerCase().includes(q)) &&
      (!signal || signalOf(c.daysAgo) === signal) &&
      (!stage || c.stage === stage),
  );
  const filtering = q !== "" || signal !== null || stage !== "";

  return (
    <div>
      {flash && (
        <div role="alert" className="mb-4 flex items-start justify-between gap-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <span>🔒 {flash}</span>
          <button onClick={() => setFlashText(null)} className="shrink-0 text-amber-700" aria-label="안내 닫기">
            ✕
          </button>
        </div>
      )}
      <PageTitle title={`${user.name} 님의 고객사 ${mine.length}곳`} sub="급한 고객사(빨강)부터 보여 드려요" />
      {mine.length === 0 ? (
        <Empty>아직 맡은 고객사가 없어요. 관리자에게 배정을 요청하세요.</Empty>
      ) : (
        <>
          <div className="mb-4 space-y-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="고객사·품목·단계·할 일로 찾기"
              className="w-full rounded-lg border border-navy-100 bg-white px-3 py-2 text-base focus:border-navy-600 focus:outline-none sm:text-sm"
            />
            <div className="flex flex-wrap items-center gap-2">
              {(["red", "yellow", "green"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setSignal(signal === s ? null : s)}
                  aria-pressed={signal === s}
                  className={`rounded-full border px-3 py-1 text-sm ${
                    signal === s ? "border-navy-700 bg-navy-700 text-white" : "border-navy-100 bg-white text-slate-700"
                  }`}
                >
                  {SIGNAL_EMOJI[s]} {count(s)}
                </button>
              ))}
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as Stage | "")}
                aria-label="단계로 거르기"
                className="rounded-full border border-navy-100 bg-white px-3 py-1 text-base sm:text-sm"
              >
                <option value="">모든 단계</option>
                {STAGES.map((st) => (
                  <option key={st}>{st}</option>
                ))}
              </select>
              {filtering && (
                <button
                  onClick={() => {
                    setQuery("");
                    setSignal(null);
                    setStage("");
                  }}
                  className="text-sm text-navy-600 underline-offset-2 hover:underline"
                >
                  필터 지우기
                </button>
              )}
            </div>
          </div>

          {shown.length === 0 ? (
            <Empty>조건에 맞는 고객사가 없어요.</Empty>
          ) : (
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {shown.map((c) => (
                <li key={c.id}>
                  <CompanyCard company={c} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
