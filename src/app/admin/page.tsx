"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { setFlash } from "@/lib/flash";
import { fetchCompanies, fetchHandovers, fetchStaff } from "@/lib/data";
import { isOffline } from "@/lib/supabase";
import { useLoad } from "@/lib/useLoad";
import { useCurrentUserId } from "@/lib/currentUser";
import { SIGNAL_EMOJI, signalOf, type Signal, type Staff } from "@/lib/types";
import { CompanyCard, Empty, ErrorBox, Loading, NeedUser, PageTitle } from "@/components/ui";
import TransferDialog, { OVERLOAD } from "@/components/TransferDialog";

const SIGNAL_TITLE: Record<Signal, string> = {
  green: "최근 7일 안에 기록",
  yellow: "8~14일 기록 없음",
  red: "15일 이상 기록 없음",
};

// 화면 ④ 관리자 대시보드
export default function AdminPage() {
  const router = useRouter();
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
  const [transfer, setTransfer] = useState<{ from: Staff; only?: number[] } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState<Signal | null>(null); // 신호등 카드 필터

  // 직원 역할로 주소를 직접 쳐서 들어오면 내 고객사로 돌려보냅니다 (시연판은 로그인이 없어 화면에서만 막음)
  const role = data?.staff.find((s) => s.id === userId)?.role;
  const notManager = data !== null && userId !== null && role !== "manager";
  useEffect(() => {
    if (!notManager) return;
    setFlash("관리자만 볼 수 있어요. 내 고객사 화면으로 옮겼어요.");
    router.replace("/my");
  }, [notManager, router]);

  if (userId === null) return <NeedUser />;
  if (notManager) return <Loading />;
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

      <div className="mb-3 grid grid-cols-3 gap-2 sm:gap-3">
        {(["green", "yellow", "red"] as const).map((key) => {
          const on = filter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(on ? null : key)}
              aria-pressed={on}
              className={`rounded-xl border p-2.5 text-center transition sm:p-3 ${
                on ? "border-navy-700 bg-navy-50 ring-2 ring-navy-700" : "border-navy-100 bg-white hover:border-navy-600"
              }`}
            >
              <div className="text-xl">{SIGNAL_EMOJI[key]}</div>
              <div className="text-2xl font-bold text-navy-900">{count(key)}</div>
              <div className="text-[11px] leading-tight text-slate-600 sm:text-xs">{SIGNAL_TITLE[key]}</div>
            </button>
          );
        })}
      </div>
      <p className="mb-4 text-center text-xs text-slate-400">
        {filter ? "같은 카드를 다시 누르면 필터가 풀려요." : "카드를 누르면 해당 고객사만 아래에 보여 드려요."}
      </p>

      {filter && (
        <section className="mb-6" aria-live="polite">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-navy-900">
              {SIGNAL_EMOJI[filter]} {SIGNAL_TITLE[filter]} · {count(filter)}곳
            </h2>
            <button onClick={() => setFilter(null)} className="text-xs text-navy-600 underline">
              필터 풀기
            </button>
          </div>
          {count(filter) === 0 ? (
            <Empty>해당하는 고객사가 없어요.</Empty>
          ) : (
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {companies
                .filter((c) => signalOf(c.daysAgo) === filter)
                .sort((a, b) => b.daysAgo - a.daysAgo)
                .map((c) => (
                  <li key={c.id}>
                    <CompanyCard company={c} />
                  </li>
                ))}
            </ul>
          )}
        </section>
      )}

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
                      onClick={() => setTransfer({ from: s })}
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
            {risky.map((c) => {
              const owner = data.staff.find((s) => s.id === c.ownerId);
              return (
                // 카드(링크)와 버튼을 형제로 두어 버튼 클릭이 카드 클릭으로 번지지 않게 함
                <li key={c.id} className="flex items-stretch gap-2">
                  <div className="min-w-0 flex-1">
                    <CompanyCard company={c} />
                  </div>
                  <div className="flex w-[6.25rem] shrink-0 flex-col justify-center gap-2">
                    <Link
                      href={`/company/${c.id}#record`}
                      className="rounded-lg border border-navy-600 px-2 py-1.5 text-center text-xs font-medium text-navy-700 hover:bg-navy-50"
                    >
                      기록 보기
                    </Link>
                    <button
                      type="button"
                      onClick={() => owner && setTransfer({ from: owner, only: [c.id] })}
                      disabled={!owner || isOffline}
                      className="whitespace-nowrap rounded-lg bg-navy-700 px-2 py-1.5 text-xs font-medium text-white hover:bg-navy-900 disabled:opacity-40"
                    >
                      담당자 바꾸기
                    </button>
                  </div>
                </li>
              );
            })}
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

      {transfer && (
        <TransferDialog
          from={transfer.from}
          companies={ownedBy(transfer.from.id)}
          staff={data.staff}
          ownedCount={(id) => ownedBy(id).length}
          initialChecked={transfer.only}
          onClose={() => setTransfer(null)}
          onDone={(msg) => {
            setTransfer(null);
            setNotice(msg);
            reload();
          }}
        />
      )}
    </div>
  );
}
