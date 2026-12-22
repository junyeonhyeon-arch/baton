"use client";

import { useState } from "react";
import { fetchReportData, type ReportActivity, type ReportHandover } from "@/lib/data";
import { useLoad } from "@/lib/useLoad";
import { copyText } from "@/lib/copy";
import { STAGES, type Company, type Stage, type Staff } from "@/lib/types";
import { useT } from "@/lib/i18n";

// N9 관리자 월간 지원 실적: 이미 쌓인 기록에서 자동으로 셉니다 (새로 입력할 것 없음, AI 없음)
const RANK: Record<Stage, number> = Object.fromEntries(STAGES.map((s, i) => [s, i])) as Record<Stage, number>;

type Period = "this" | "last";

function monthRange(period: Period, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth() - (period === "last" ? 1 : 0), 1);
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
  return { start, end };
}

export function summarize(
  activities: ReportActivity[], // 오래된 순
  handovers: ReportHandover[],
  start: Date,
  end: Date,
) {
  const inRange = (iso: string) => {
    const d = new Date(iso);
    return d >= start && d < end;
  };
  const lastStage = new Map<number, Stage>(); // 고객사별 직전 단계
  const companies = new Set<number>();
  const up = new Set<number>();
  const contracts = new Set<number>();
  const byAuthor = new Map<string, number>();
  let records = 0;
  for (const a of activities) {
    const prev = lastStage.get(a.companyId);
    if (inRange(a.createdAt)) {
      records++;
      companies.add(a.companyId);
      byAuthor.set(a.authorId, (byAuthor.get(a.authorId) ?? 0) + 1);
      if (prev !== undefined && RANK[a.stage] > RANK[prev]) up.add(a.companyId);
      if (a.stage === "계약" && prev !== "계약") contracts.add(a.companyId);
    }
    lastStage.set(a.companyId, a.stage);
  }
  const handedOver = handovers.filter((h) => inRange(h.createdAt)).reduce((n, h) => n + h.companyCount, 0);
  return { records, companies: companies.size, up: up.size, contracts: contracts.size, handedOver, byAuthor };
}

export default function MonthlyReport({ teamName, staff, companies }: { teamName: string; staff: Staff[]; companies: Company[] }) {
  const t = useT();
  const [period, setPeriod] = useState<Period>("this");
  const [copy, setCopy] = useState<"idle" | "done" | "fail">("idle");
  // 고객사 목록이 바뀌면(기록 추가·담당 변경 후) 다시 읽습니다
  const key = companies.map((c) => `${c.id}:${c.daysAgo}:${c.ownerId}`).join(",");
  const { data, error, reload } = useLoad(() => fetchReportData(), `report-${key}`);

  const { start, end } = monthRange(period);
  const month = start.toLocaleDateString(t.locale, { year: "numeric", month: "long" });
  const overdue = companies.filter((c) => c.nextAction && c.dueDaysLeft !== null && c.dueDaysLeft < 0).length;
  const r = data ? summarize(data.activities, data.handovers, start, end) : null;
  const nameOf = (id: string) => staff.find((s) => s.id === id)?.name ?? t("unknown");
  const authors = r ? [...r.byAuthor.entries()].sort((a, b) => b[1] - a[1]) : [];
  const top = Math.max(1, ...authors.map(([, n]) => n));

  async function doCopy() {
    if (!r) return;
    const text = t("rep_text", {
      month,
      team: teamName,
      records: r.records,
      companies: r.companies,
      up: r.up,
      contracts: r.contracts,
      handovers: r.handedOver,
      overdue,
    });
    setCopy((await copyText(text)) ? "done" : "fail");
  }

  const tile = (label: string, value: number, warn = false) => (
    <div className={`rounded-lg p-3 ${warn && value > 0 ? "bg-rose-50" : "bg-navy-50"}`}>
      <div className={`text-2xl font-bold ${warn && value > 0 ? "text-rose-700" : "text-navy-900"}`}>{value}</div>
      <div className="mt-0.5 text-xs text-slate-600">{label}</div>
    </div>
  );

  return (
    <section className="mt-6 rounded-xl border border-navy-100 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-navy-900">
          {t("rep_title")} <span className="font-normal text-slate-500">· {month}</span>
        </h2>
        <div className="flex gap-1" role="group" aria-label={t("rep_title")}>
          {(["this", "last"] as const).map((p) => (
            <button
              key={p}
              onClick={() => {
                setPeriod(p);
                setCopy("idle");
              }}
              aria-pressed={period === p}
              className={`rounded-full border px-3 py-1 text-xs ${
                period === p ? "border-navy-700 bg-navy-700 text-white" : "border-navy-100 bg-white text-slate-700"
              }`}
            >
              {p === "this" ? t("rep_this") : t("rep_last")}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-xs text-slate-400">{t("rep_note")}</p>

      {error && !data ? (
        <p className="mt-3 text-center text-sm text-rose-700">
          {t("admin_loadErr")}{" "}
          <button onClick={reload} className="underline">
            {t("retry")}
          </button>
        </p>
      ) : !r ? (
        <p className="mt-3 text-center text-sm text-slate-400">{t("loading")}</p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {tile(t("rep_records"), r.records)}
            {tile(t("rep_companies"), r.companies)}
            {tile(t("rep_up"), r.up)}
            {tile(t("rep_contracts"), r.contracts)}
            {tile(t("rep_handovers"), r.handedOver)}
            {tile(t("rep_overdue"), overdue, true)}
          </div>

          <h3 className="mt-4 text-xs font-semibold text-slate-600">{t("rep_byStaff")}</h3>
          {authors.length === 0 ? (
            <p className="mt-1 text-sm text-slate-400">{t("rep_empty")}</p>
          ) : (
            <ul className="mt-1.5 space-y-1.5">
              {authors.map(([id, n]) => (
                <li key={id} className="flex items-center gap-2 text-sm">
                  <span className="w-24 shrink-0 truncate text-slate-600">{nameOf(id)}</span>
                  <span className="h-2.5 rounded-full bg-navy-600" style={{ width: `${(n / top) * 60}%` }} />
                  <span className="text-xs text-slate-500">{n}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              onClick={doCopy}
              className="rounded-lg border border-navy-600 px-3 py-1.5 text-sm font-medium text-navy-700 hover:bg-navy-50"
            >
              {copy === "done" ? t("rep_copied") : t("rep_copy")}
            </button>
            {copy === "fail" && <span className="text-sm text-rose-700">{t("rep_copyErr")}</span>}
          </div>
        </>
      )}
    </section>
  );
}
