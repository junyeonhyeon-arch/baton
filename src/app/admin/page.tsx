"use client";

import { useState } from "react";
import { fetchCompanies, fetchHandovers, fetchStaff } from "@/lib/data";
import { isOffline } from "@/lib/supabase";
import { useLoad } from "@/lib/useLoad";
import { useCurrentUserId } from "@/lib/currentUser";
import { signalOf, type Signal, type Staff } from "@/lib/types";
import { CompanyCard, Empty, ErrorBox, Loading, NeedUser, PageTitle } from "@/components/ui";
import TransferDialog from "@/components/TransferDialog";

const OVERLOAD = 6; // 과부하 기준선 (PRD F5)

// 화면 ④ 관리자 대시보드
export default function AdminPage() {
  const userId = useCurrentUserId();
  const { data, error, loading, reload } = useLoad(
    () =>
      Promise.all([fetchStaff(), fetchCompanies(), fetchHandovers()]).then(([staff, companies, handovers]) => ({
        staff,
        companies,
        handovers,
      })),
    "admin",
  );
  const [transferFrom, setTransferFrom] = useState<Staff | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (userId === null) return <NeedUser />;
  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox message="대시보드를 불러오지 못했어요." onRetry={reload} />;
  if (!data) return null;

  const { companies, handovers } = data;
  const staff = data.staff.filter((s) => s.role === "staff");
  const nameOf = (id: number) => data.staff.find((s) => s.id === id)?.name ?? "알 수 없음";
  const ownedBy = (id: number) => companies.filter((c) => c.ownerId === id);
  const max = Math.max(OVERLOAD + 2, ...staff.map((s) => ownedBy(s.id).length));
  const count = (sig: Signal) => companies.filter((c) => signalOf(c.daysAgo) === sig).length;
  const risky = companies.filter((c) => signalOf(c.daysAgo) === "red").sort((a, b) => b.daysAgo - a.daysAgo);

  if (companies.length === 0) return <Empty>아직 고객사가 없어요. 시연 데이터를 초기화해 주세요.</Empty>;

  return (
    <div>
      <PageTitle title="지사화 고객사 현황" sub="담당자별 업무량과 위험 고객사를 한눈에" />

      {notice && (
        <div className="mb-4 flex items-start justify-between gap-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="shrink-0 text-emerald-600" aria-label="알림 닫기">
            ✕
          </button>
        </div>
      )}

      <div className="mb-6 grid grid-cols-3 gap-3">
        {(
          [
            ["🟢", "green", "7일 이내"],
            ["🟡", "yellow", "8~14일"],
            ["🔴", "red", "15일 이상"],
          ] as const
        ).map(([emoji, key, label]) => (
          <div key={key} className="rounded-xl border border-navy-100 bg-white p-3 text-center">
            <div className="text-xl">{emoji}</div>
            <div className="text-2xl font-bold text-navy-900">{count(key)}</div>
            <div className="text-[11px] text-slate-400">{label}</div>
          </div>
        ))}
      </div>

      <section className="rounded-xl border border-navy-100 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-navy-900">
          담당자별 업무량 <span className="font-normal text-slate-400">(점선: 과부하 기준 {OVERLOAD}곳)</span>
        </h2>
        <ul className="space-y-4">
          {staff.map((s) => {
            const mine = ownedBy(s.id);
            const reds = mine.filter((c) => signalOf(c.daysAgo) === "red").length;
            const over = mine.length > OVERLOAD;
            return (
              <li key={s.id}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">
                    {s.name}
                    {s.status === "leaving" && <span className="ml-1 text-xs text-rose-600">퇴사 예정</span>}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className={`text-sm ${over ? "font-semibold text-rose-600" : "text-slate-600"}`}>
                      {mine.length}곳 · 🔴{reds}
                      {over && " · 과부하"}
                    </span>
                    <button
                      onClick={() => setTransferFrom(s)}
                      disabled={mine.length === 0 || isOffline}
                      className="rounded-lg border border-navy-600 px-2.5 py-1 text-xs font-medium text-navy-700 hover:bg-navy-50 disabled:border-navy-100 disabled:text-slate-300"
                    >
                      담당자 변경
                    </button>
                  </span>
                </div>
                <div className="relative mt-1.5 h-5 rounded bg-navy-50">
                  <div
                    className={`h-5 rounded transition-all duration-700 ${over ? "bg-rose-500" : "bg-navy-600"}`}
                    style={{ width: `${(mine.length / max) * 100}%` }}
                  />
                  <div
                    className="absolute inset-y-0 border-l-2 border-dashed border-rose-400"
                    style={{ left: `${(OVERLOAD / max) * 100}%` }}
                  />
                </div>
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
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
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
        {handovers.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">아직 인수인계가 없어요.</p>
        ) : (
          <ul className="mt-2 space-y-1.5 text-sm">
            {handovers.map((h) => (
              <li key={h.id} className="flex justify-between gap-2">
                <span>
                  {nameOf(h.fromStaffId)} → <b>{nameOf(h.toStaffId)}</b> · 고객사 {h.companyCount}곳
                </span>
                <span className="shrink-0 text-xs text-slate-400">
                  {new Date(h.createdAt).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {transferFrom && (
        <TransferDialog
          from={transferFrom}
          companies={ownedBy(transferFrom.id)}
          staff={data.staff}
          onClose={() => setTransferFrom(null)}
          onDone={(msg) => {
            setTransferFrom(null);
            setNotice(msg);
            reload();
          }}
        />
      )}
    </div>
  );
}
