"use client";

import { useState } from "react";
import { fetchCompanies } from "@/lib/data";
import { useLoad } from "@/lib/useLoad";
import { useMe } from "@/lib/me";
import { SIGNAL_EMOJI, SIGNAL_ORDER, STAGES, signalOf, type Signal, type Stage } from "@/lib/types";
import { CompanyCard, Empty, ErrorBox, Loading, PageTitle } from "@/components/ui";
import { useT } from "@/lib/i18n";

// 화면 ② 내 고객사 목록
export default function MyCompaniesPage() {
  const t = useT();
  const me = useMe();
  const user = me.profile;
  // 로그인한 사람의 팀 고객사만 데이터베이스가 돌려줍니다 (RLS)
  const { data, error, loading, reload } = useLoad(
    () => (user ? fetchCompanies().then((companies) => ({ companies })) : Promise.resolve(null)),
    `my-${user?.id ?? "none"}`,
  );
  // N3 검색·필터
  const [query, setQuery] = useState("");
  const [signal, setSignal] = useState<Signal | null>(null);
  const [stage, setStage] = useState<Stage | "">("");
  // N5 이번 주 할 일: 7일 안에 마감이거나 지난 것
  const [week, setWeek] = useState(false);

  if (me.error) return <ErrorBox message={me.error} onRetry={me.retry} />;
  if (!user || loading) return <Loading />;
  if (error || !data) return <ErrorBox message={t("my_loadErr")} onRetry={reload} />;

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
  const inWeek = (c: (typeof mine)[number]) => c.nextAction !== "" && c.dueDaysLeft !== null && c.dueDaysLeft <= 7;
  const weekCount = mine.filter(inWeek).length;
  const q = query.trim().toLowerCase();
  const shown = mine.filter(
    (c) =>
      (!q || `${c.name} ${c.product} ${c.stage} ${t.stage(c.stage)} ${c.nextAction} ${c.caution}`.toLowerCase().includes(q)) &&
      (!signal || signalOf(c.daysAgo) === signal) &&
      (!stage || c.stage === stage) &&
      (!week || inWeek(c)),
  );
  // 이번 주 할 일만 볼 때는 마감이 가까운 순서로
  if (week) shown.sort((a, b) => (a.dueDaysLeft ?? 0) - (b.dueDaysLeft ?? 0));
  const filtering = q !== "" || signal !== null || stage !== "" || week;

  return (
    <div>
      <PageTitle title={t("my_title", { name: user.name, n: mine.length })} sub={t("my_sub")} />
      {mine.length === 0 ? (
        <Empty>{t("my_empty")}</Empty>
      ) : (
        <>
          <div className="mb-4 space-y-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("my_search")}
              className="w-full rounded-lg border border-navy-100 bg-white px-3 py-2 text-base focus:border-navy-600 focus:outline-none sm:text-sm"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setWeek(!week)}
                aria-pressed={week}
                title={t("my_weekHint")}
                className={`rounded-full border px-3 py-1 text-sm ${
                  week ? "border-navy-700 bg-navy-700 text-white" : "border-navy-100 bg-white text-slate-700"
                }`}
              >
                📅 {t("my_week", { n: weekCount })}
              </button>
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
                aria-label={t("my_stageFilter")}
                className="rounded-full border border-navy-100 bg-white px-3 py-1 text-base sm:text-sm"
              >
                <option value="">{t("my_allStages")}</option>
                {STAGES.map((st) => (
                  <option key={st} value={st}>
                    {t.stage(st)}
                  </option>
                ))}
              </select>
              {filtering && (
                <button
                  onClick={() => {
                    setQuery("");
                    setSignal(null);
                    setStage("");
                    setWeek(false);
                  }}
                  className="text-sm text-navy-600 underline-offset-2 hover:underline"
                >
                  {t("my_clear")}
                </button>
              )}
            </div>
          </div>

          {shown.length === 0 ? (
            <Empty>{t("my_noMatch")}</Empty>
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
