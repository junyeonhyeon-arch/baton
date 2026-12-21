"use client";

import { useState } from "react";
import { fetchCompanies, fetchHandovers, fetchStaff, seedTeamSample } from "@/lib/data";
import { useLoad } from "@/lib/useLoad";
import { useMe } from "@/lib/me";
import { signalOf, type Signal, type Staff } from "@/lib/types";
import { CompanyCard, Empty, ErrorBox, Loading, PageTitle } from "@/components/ui";
import TransferDialog from "@/components/TransferDialog";
import TeamPanel from "@/components/TeamPanel";
import AddCompanyDialog from "@/components/AddCompanyDialog";

const OVERLOAD = 6; // 과부하 기준선 (PRD F5)

// 화면 ④ 관리자 대시보드
export default function AdminPage() {
  const me = useMe("manager"); // 직원이 들어오면 내 고객사로 보냄
  const user = me.profile;
  const { data, error, loading, reload } = useLoad(
    () =>
      user
        ? Promise.all([fetchStaff(), fetchCompanies(), fetchHandovers()]).then(([staff, companies, handovers]) => ({
            staff,
            companies,
            handovers,
          }))
        : Promise.resolve(null),
    `admin-${user?.id ?? "none"}`,
  );
  const [transferFrom, setTransferFrom] = useState<Staff | null>(null);
  const [adding, setAdding] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function seed(replace: boolean) {
    if (replace && !window.confirm("우리 팀의 고객사·기록·인수인계 기록을 모두 지우고 샘플을 다시 넣어요. 다른 팀은 바뀌지 않아요. 계속할까요?"))
      return;
    setSeeding(true);
    setActionError(null);
    try {
      const n = await seedTeamSample(replace);
      setNotice(`가상 샘플 고객사 ${n}곳을 우리 팀 직원들에게 나눠 넣었어요.`);
      reload();
    } catch (e) {
      console.error(e);
      setActionError("샘플을 넣지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSeeding(false);
    }
  }

  if (me.error) return <ErrorBox message={me.error} onRetry={me.retry} />;
  if (!user || (loading && !data)) return <Loading />;
  if (error && !data) return <ErrorBox message="대시보드를 불러오지 못했어요." onRetry={reload} />;
  if (!data) return null;

  const { companies, handovers } = data;
  const ownedBy = (id: string) => companies.filter((c) => c.ownerId === id);
  // 업무량 막대: 직원 전원 + 고객사를 맡고 있는 관리자
  const staff = data.staff.filter((s) => s.role === "staff" || ownedBy(s.id).length > 0);
  const hasStaff = data.staff.some((s) => s.role === "staff");
  const nameOf = (id: string) => data.staff.find((s) => s.id === id)?.name ?? "알 수 없음";
  const max = Math.max(OVERLOAD + 2, ...staff.map((s) => ownedBy(s.id).length));
  const count = (sig: Signal) => companies.filter((c) => signalOf(c.daysAgo) === sig).length;
  const risky = companies.filter((c) => signalOf(c.daysAgo) === "red").sort((a, b) => b.daysAgo - a.daysAgo);

  const teamPanel = (
    <TeamPanel teamName={user.teamName} staff={data.staff} companies={companies} onChanged={reload} />
  );
  const addButton = (
    <button
      onClick={() => setAdding(true)}
      className="rounded-lg border border-navy-600 px-3 py-1.5 text-sm font-medium text-navy-700 hover:bg-navy-50"
    >
      + 고객사 추가
    </button>
  );
  const dialogs = (
    <>
      {adding && (
        <AddCompanyDialog
          staff={data.staff}
          onClose={() => setAdding(false)}
          onDone={(msg) => {
            setAdding(false);
            setNotice(msg);
            reload();
          }}
        />
      )}
    </>
  );
  const noticeBox = (
    <>
      {notice && (
        <div className="mb-4 flex items-start justify-between gap-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="shrink-0 text-emerald-600" aria-label="알림 닫기">
            ✕
          </button>
        </div>
      )}
      {actionError && <p className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{actionError}</p>}
    </>
  );

  // 빈 팀: 샘플 넣기 또는 고객사 추가로 시작
  if (companies.length === 0)
    return (
      <div>
        <PageTitle title="지사화 고객사 현황" sub={user.teamName} />
        {noticeBox}
        <div className="rounded-xl border border-dashed border-navy-100 bg-white p-6 text-center">
          <p className="text-sm text-slate-600">아직 고객사가 없어요. 샘플 고객사를 넣거나 직접 추가해서 시작하세요.</p>
          {!hasStaff && (
            <p className="mt-1 text-xs text-slate-500">직원이 없으면 샘플은 관리자에게 배정돼요. 직원이 들어오면 담당자 변경으로 나눠 주세요.</p>
          )}
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              onClick={() => seed(false)}
              disabled={seeding}
              className="rounded-lg bg-navy-700 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-900 disabled:opacity-50"
            >
              {seeding ? "넣는 중…" : "샘플 고객사 넣기"}
            </button>
            {addButton}
          </div>
        </div>
        <div className="mt-6">{teamPanel}</div>
        {dialogs}
      </div>
    );

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <PageTitle title="지사화 고객사 현황" sub={`${user.teamName} · 담당자별 업무량과 위험 고객사를 한눈에`} />
        {addButton}
      </div>

      {noticeBox}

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
                      disabled={mine.length === 0}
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

      <div className="mt-6">{teamPanel}</div>

      <p className="mt-8 text-center">
        <button onClick={() => seed(true)} disabled={seeding} className="text-xs text-slate-400 underline hover:text-slate-600">
          {seeding ? "다시 넣는 중…" : "우리 팀 샘플 다시 넣기"}
        </button>
      </p>

      {dialogs}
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
