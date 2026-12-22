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
import MonthlyReport from "@/components/MonthlyReport";
import { useT } from "@/lib/i18n";

const OVERLOAD = 6; // 과부하 기준선 (PRD F5)

// 화면 ④ 관리자 대시보드
export default function AdminPage() {
  const t = useT();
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
    if (replace && !window.confirm(t("seed_confirm")))
      return;
    setSeeding(true);
    setActionError(null);
    try {
      const n = await seedTeamSample(replace);
      setNotice(t("seed_done", { n }));
      reload();
    } catch (e) {
      console.error(e);
      setActionError(t("seed_err"));
    } finally {
      setSeeding(false);
    }
  }

  if (me.error) return <ErrorBox message={me.error} onRetry={me.retry} />;
  if (!user || (loading && !data)) return <Loading />;
  if (error && !data) return <ErrorBox message={t("admin_loadErr")} onRetry={reload} />;
  if (!data) return null;

  const { companies, handovers } = data;
  const ownedBy = (id: string) => companies.filter((c) => c.ownerId === id);
  // 업무량 막대: 직원 전원 + 고객사를 맡고 있는 관리자
  const staff = data.staff.filter((s) => s.role === "staff" || ownedBy(s.id).length > 0);
  const hasStaff = data.staff.some((s) => s.role === "staff");
  const nameOf = (id: string) => data.staff.find((s) => s.id === id)?.name ?? t("unknown");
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
      {t("addCompany")}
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
          <button onClick={() => setNotice(null)} className="shrink-0 text-emerald-600" aria-label={t("closeNotice")}>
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
        <PageTitle title={t("admin_title")} sub={user.teamName} />
        {noticeBox}
        <div className="rounded-xl border border-dashed border-navy-100 bg-white p-6 text-center">
          <p className="text-sm text-slate-600">{t("empty_team")}</p>
          {!hasStaff && (
            <p className="mt-1 text-xs text-slate-500">{t("empty_noStaff")}</p>
          )}
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              onClick={() => seed(false)}
              disabled={seeding}
              className="rounded-lg bg-navy-700 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-900 disabled:opacity-50"
            >
              {seeding ? t("seeding") : t("seed_btn")}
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
        <PageTitle title={t("admin_title")} sub={t("admin_sub", { team: user.teamName })} />
        {addButton}
      </div>

      {noticeBox}

      <div className="mb-6 grid grid-cols-3 gap-3">
        {(
          [
            ["🟢", "green", "sig_green"],
            ["🟡", "yellow", "sig_yellow"],
            ["🔴", "red", "sig_red"],
          ] as const
        ).map(([emoji, key, label]) => (
          <div key={key} className="rounded-xl border border-navy-100 bg-white p-3 text-center">
            <div className="text-xl">{emoji}</div>
            <div className="text-2xl font-bold text-navy-900">{count(key)}</div>
            <div className="text-[11px] text-slate-400">{t(label)}</div>
          </div>
        ))}
      </div>

      <section className="rounded-xl border border-navy-100 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-navy-900">
          {t("workload_title")} <span className="font-normal text-slate-400">{t("workload_hint", { n: OVERLOAD })}</span>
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
                    {s.status === "leaving" && <span className="ms-1 text-xs text-rose-600">{t("leaving")}</span>}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className={`text-sm ${over ? "font-semibold text-rose-600" : "text-slate-600"}`}>
                      {t("companyCount", { n: mine.length })} · 🔴{reds}
                      {over && ` · ${t("overload")}`}
                    </span>
                    <button
                      onClick={() => setTransferFrom(s)}
                      disabled={mine.length === 0}
                      className="rounded-lg border border-navy-600 px-2.5 py-1 text-xs font-medium text-navy-700 hover:bg-navy-50 disabled:border-navy-100 disabled:text-slate-300"
                    >
                      {t("changeOwner")}
                    </button>
                  </span>
                </div>
                <div className="relative mt-1.5 h-5 rounded bg-navy-50">
                  <div
                    className={`h-5 rounded transition-all duration-700 ${over ? "bg-rose-500" : "bg-navy-600"}`}
                    style={{ width: `${(mine.length / max) * 100}%` }}
                  />
                  <div
                    className="absolute inset-y-0 border-s-2 border-dashed border-rose-400"
                    style={{ insetInlineStart: `${(OVERLOAD / max) * 100}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-6">
        <h2 className="mb-3 text-sm font-semibold text-navy-900">{t("risky_title")}</h2>
        {risky.length === 0 ? (
          <Empty>{t("risky_empty")}</Empty>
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
        <h2 className="text-sm font-semibold text-navy-900">{t("handovers_title")}</h2>
        {handovers.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">{t("handovers_empty")}</p>
        ) : (
          <ul className="mt-2 space-y-1.5 text-sm">
            {handovers.map((h) => (
              <li key={h.id} className="flex justify-between gap-2">
                <span>
                  {nameOf(h.fromStaffId)} {t.dir === "rtl" ? "←" : "→"} <b>{nameOf(h.toStaffId)}</b> · {t("handover_count", { n: h.companyCount })}
                </span>
                <span className="shrink-0 text-xs text-slate-400">
                  {t.time(h.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <MonthlyReport teamName={user.teamName} staff={data.staff} companies={companies} />

      <div className="mt-6">{teamPanel}</div>

      <p className="mt-8 text-center">
        <button onClick={() => seed(true)} disabled={seeding} className="text-xs text-slate-400 underline hover:text-slate-600">
          {seeding ? t("reseeding") : t("reseed_btn")}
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
