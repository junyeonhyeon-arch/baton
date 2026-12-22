"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { addActivity, fetchActivities, fetchCompany, fetchStaff, updateCompanyInfo } from "@/lib/data";
import { buildNotice, type NoticeLang } from "@/lib/notice";
import { KOREA_TZ, TIMEZONES, clockIn, tzLabel, type Clock } from "@/lib/timezones";
import { useLoad } from "@/lib/useLoad";
import { useMe } from "@/lib/me";
import { supabase } from "@/lib/supabase";
import { authMessage } from "@/lib/auth";
import { STAGES, type Activity, type Company, type Stage } from "@/lib/types";
import { DueBadge, ErrorBox, HandoverBadge, Loading, SignalDot, StageBadge } from "@/components/ui";
import { useT } from "@/lib/i18n";

// 화면 ③ 고객사 상세 본문 (클라이언트). useParams 때문에 page.tsx에서 Suspense로 감쌉니다.
export default function CompanyDetail() {
  const { id } = useParams<{ id: string }>();
  const companyId = Number(id);
  const t = useT();
  const me = useMe();
  const user = me.profile;
  const { data, error, loading, reload } = useLoad(
    () =>
      user
        ? Promise.all([fetchCompany(companyId), fetchActivities(companyId), fetchStaff()]).then(
            ([company, activities, staff]) => ({ company, activities, staff }),
          )
        : Promise.resolve(null),
    `company-${companyId}-${user?.id ?? "none"}`,
  );

  if (me.error) return <ErrorBox message={me.error} onRetry={me.retry} />;
  if (!user || (loading && !data)) return <Loading />;
  if (error && !data) return <ErrorBox message={t("c_loadErr")} onRetry={reload} />;
  if (!data) return null;

  const isManager = user.role === "manager";
  const backHref = isManager ? "/admin" : "/my";
  const { company, activities, staff } = data;
  const nameOf = (sid: string | null) => staff.find((s) => s.id === sid)?.name ?? t("unknown");

  if (!company) {
    return (
      <p className="text-center text-slate-500">
        {t("c_notFound")}{" "}
        <Link href={backHref} className="text-navy-600 underline">
          {t("c_back")}
        </Link>
      </p>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link href={backHref} className="text-sm text-navy-600 hover:underline">
        {t("c_backArrow")}
      </Link>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <SignalDot daysAgo={company.daysAgo} />
        <h1 className="text-2xl font-bold text-navy-900">{company.name}</h1>
        <StageBadge stage={company.stage} />
        <HandoverBadge company={company} />
      </div>
      <p className="mt-1 text-sm text-slate-500">
        {t("c_meta", { product: company.product, owner: nameOf(company.ownerId), when: t.ago(company.daysAgo) })}
      </p>

      {/* 인수인계 요약 박스 (F4) */}
      <section className="mt-5 rounded-xl border-2 border-navy-600 bg-navy-50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-navy-700">{t("c_summary")}</h2>
          {company.previousOwnerId && (
            <span className="text-xs text-navy-600">{t("c_from", { name: nameOf(company.previousOwnerId) })}</span>
          )}
        </div>
        <dl className="mt-2 space-y-1.5 text-sm">
          <Row label={t("c_stage")} value={t.stage(company.stage)} />
          <Row
            label={t("c_next")}
            value={
              company.nextAction ? (
                <>
                  {company.nextAction} <DueBadge daysLeft={company.dueDaysLeft} />
                </>
              ) : (
                t("none")
              )
            }
          />
          <Row label={t("c_caution")} value={company.caution || t("none")} />
        </dl>
      </section>

      <InfoCard key={`info-${company.id}-${activities.length}`} company={company} canEdit={company.ownerId === user.id || isManager} onSaved={reload} />

      {company.previousOwnerId && (company.ownerId === user.id || isManager) && (
        <NoticeCard
          company={company}
          teamName={user.teamName}
          newOwner={nameOf(company.ownerId)}
          prevOwner={nameOf(company.previousOwnerId)}
        />
      )}

      <AiSummary key={activities.length} companyId={company.id} activities={activities} nameOf={nameOf} />

      {company.ownerId === user.id || isManager ? (
        <ActivityForm company={company} onSaved={reload} />
      ) : (
        <p className="mt-5 rounded-xl border border-dashed border-navy-100 bg-white p-4 text-center text-sm text-slate-500">
          {t("err_ownerOnly")}
        </p>
      )}

      {/* 타임라인 (F3) */}
      <section className="mt-5">
        <h2 className="text-sm font-semibold text-navy-900">{t("c_timeline", { n: activities.length })}</h2>
        {activities.length === 0 ? (
          <p className="mt-2 rounded-xl border border-dashed border-navy-100 bg-white p-6 text-center text-sm text-slate-500">
            {t("c_timelineEmpty")}
          </p>
        ) : (
          <ol className="mt-2 space-y-2 border-s-2 border-navy-100 ps-4">
            {activities.map((a) => (
              <li key={a.id} className="relative rounded-xl border border-navy-100 bg-white p-3">
                <span className="absolute -start-[23px] top-4 h-3 w-3 rounded-full border-2 border-white bg-navy-600" />
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>{t.date(a.createdAt)}</span>
                  <span>·</span>
                  <span className="font-medium text-slate-700">{nameOf(a.authorId)}</span>
                  <StageBadge stage={a.stageAfter} />
                </div>
                <p className="mt-1 text-sm">{a.content}</p>
                {a.nextAction && (
                  <p className="mt-1 text-xs text-navy-600">
                    {a.nextActionDue
                      ? t("c_nextLineDue", { v: a.nextAction, date: t.day(a.nextActionDue) })
                      : t("c_nextLine", { v: a.nextAction })}
                  </p>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-2">
      <dt className="w-20 shrink-0 text-slate-500">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

// 기록 추가 폼 (F3)
function ActivityForm({ company, onSaved }: { company: Company; onSaved: () => void }) {
  const t = useT();
  const [content, setContent] = useState("");
  const [stage, setStage] = useState<Stage>(company.stage);
  const [nextAction, setNextAction] = useState("");
  const [due, setDue] = useState(""); // N5 마감일 (선택)
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) {
      setMessage({ ok: false, text: t("form_empty") });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      await addActivity({ companyId: company.id, content: content.trim(), stage, nextAction: nextAction.trim(), due: due || null });
      setMessage({ ok: true, text: t("form_saved") });
      setContent("");
      setNextAction("");
      setDue("");
      onSaved();
    } catch (err) {
      console.error(err);
      const msg = (err as { message?: string })?.message;
      setMessage({
        ok: false,
        text:
          msg === "owner_only"
            ? t("err_ownerOnly")
            : msg === "manager_only"
              ? t(authMessage(err))
              : t("form_err"),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="mt-5 rounded-xl border border-navy-100 bg-white p-4">
      <h2 className="text-sm font-semibold text-navy-900">{t("form_title")}</h2>
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={t("form_ph")}
        className="mt-2 h-20 w-full rounded-lg border border-navy-100 p-2 text-base sm:text-sm focus:border-navy-600 focus:outline-none"
      />
      <div className="mt-2 grid gap-2 sm:grid-cols-[auto_1fr]">
        <label className="flex items-center gap-2 text-sm">
          <span className="shrink-0 text-slate-500">{t("form_stage")}</span>
          <select
            value={stage}
            onChange={(e) => setStage(e.target.value as Stage)}
            className="rounded-lg border border-navy-100 bg-white px-2 py-1.5 text-base sm:text-sm"
          >
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {t.stage(s)}
              </option>
            ))}
          </select>
        </label>
        <input
          value={nextAction}
          onChange={(e) => setNextAction(e.target.value)}
          placeholder={t("form_nextPh")}
          className="rounded-lg border border-navy-100 px-2 py-1.5 text-base sm:text-sm focus:border-navy-600 focus:outline-none"
        />
      </div>
      <label className="mt-2 flex items-center gap-2 text-sm">
        <span className="shrink-0 text-slate-500">{t("form_due")}</span>
        <input
          type="date"
          value={due}
          onChange={(e) => setDue(e.target.value)}
          className="rounded-lg border border-navy-100 bg-white px-2 py-1.5 text-base sm:text-sm focus:border-navy-600 focus:outline-none"
        />
      </label>
      <button
        type="submit"
        disabled={saving}
        className="mt-3 w-full rounded-lg bg-navy-700 py-2.5 text-sm font-semibold text-white hover:bg-navy-900 disabled:opacity-50"
      >
        {saving ? t("form_saving") : t("form_save")}
      </button>
      {message && <p className={`mt-2 text-center text-sm ${message.ok ? "text-emerald-700" : "text-rose-700"}`}>{message.text}</p>}
    </form>
  );
}

// N6 고객사 핵심 정보 칸: 같은 팀은 보고, 담당 직원·관리자만 고칩니다 (DB 함수가 다시 확인)
const INFO_FIELDS = [
  { key: "buyerContact", label: "info_buyer", ph: "info_buyerPh" },
  { key: "certStatus", label: "info_cert", ph: "info_certPh" },
  { key: "contactPref", label: "info_pref", ph: "info_prefPh" },
  { key: "buyerLanguage", label: "info_lang", ph: "info_langPh" },
] as const;
type InfoKey = (typeof INFO_FIELDS)[number]["key"];

function InfoCard({ company, canEdit, onSaved }: { company: Company; canEdit: boolean; onSaved: () => void }) {
  const t = useT();
  const initial = (): Record<InfoKey | "buyerTimezone", string> => ({
    buyerContact: company.buyerContact,
    certStatus: company.certStatus,
    contactPref: company.contactPref,
    buyerLanguage: company.buyerLanguage,
    buyerTimezone: company.buyerTimezone,
  });
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (Object.values(form).some((v) => v.trim().length > 100)) {
      setMessage({ ok: false, text: t("info_tooLong") });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      await updateCompanyInfo(company.id, form);
      setEditing(false);
      setMessage({ ok: true, text: t("info_saved") });
      onSaved();
    } catch (err) {
      console.error(err);
      const msg = (err as { message?: string })?.message;
      setMessage({ ok: false, text: msg === "owner_only" ? t("err_ownerOnly") : t("info_err") });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mt-3 rounded-xl border border-navy-100 bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-navy-900">{t("info_title")}</h2>
        {canEdit && !editing && (
          <button
            onClick={() => {
              setForm(initial());
              setMessage(null);
              setEditing(true);
            }}
            className="rounded-lg border border-navy-600 px-2.5 py-1 text-xs font-medium text-navy-700 hover:bg-navy-50"
          >
            {t("info_edit")}
          </button>
        )}
      </div>
      {editing ? (
        <form onSubmit={save} className="mt-2 space-y-2">
          {INFO_FIELDS.map((f) => (
            <label key={f.key} className="block text-sm">
              <span className="text-slate-500">{t(f.label)}</span>
              <input
                value={form[f.key]}
                maxLength={100}
                onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                placeholder={t(f.ph)}
                className="mt-1 w-full rounded-lg border border-navy-100 px-2 py-1.5 text-base sm:text-sm focus:border-navy-600 focus:outline-none"
              />
            </label>
          ))}
          <label className="block text-sm">
            <span className="text-slate-500">{t("info_tz")}</span>
            <select
              value={form.buyerTimezone}
              onChange={(e) => setForm({ ...form, buyerTimezone: e.target.value })}
              className="mt-1 w-full rounded-lg border border-navy-100 bg-white px-2 py-1.5 text-base sm:text-sm"
            >
              <option value="">{t("info_tzNone")}</option>
              {/* 목록에 없는 값이 저장돼 있으면 그대로 보여 줌 */}
              {form.buyerTimezone && !(TIMEZONES as readonly string[]).includes(form.buyerTimezone) && (
                <option value={form.buyerTimezone}>{tzLabel(form.buyerTimezone)}</option>
              )}
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tzLabel(tz)}
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="flex-1 rounded-lg border border-navy-100 py-2 text-sm text-slate-600"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 rounded-lg bg-navy-700 py-2 text-sm font-semibold text-white hover:bg-navy-900 disabled:opacity-50"
            >
              {saving ? t("form_saving") : t("info_save")}
            </button>
          </div>
        </form>
      ) : (
        <dl className="mt-2 grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-2">
          {INFO_FIELDS.map((f) => (
            <div key={f.key} className="flex gap-2">
              <dt className="w-28 shrink-0 text-slate-500">{t(f.label)}</dt>
              <dd className={company[f.key] ? "font-medium" : "text-slate-400"}>{company[f.key] || t("info_empty")}</dd>
            </div>
          ))}
        </dl>
      )}
      {!editing && company.buyerTimezone && <BuyerClock tz={company.buyerTimezone} />}
      {message && <p className={`mt-2 text-center text-sm ${message.ok ? "text-emerald-700" : "text-rose-700"}`}>{message.text}</p>}
    </section>
  );
}

// N8 바이어 현지·한국 시각과 업무 시간 (30초마다 갱신)
function BuyerClock({ tz }: { tz: string }) {
  const t = useT();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  const local = clockIn(tz, t.locale, now);
  const korea = clockIn(KOREA_TZ, t.locale, now);
  return (
    <div className="mt-3 rounded-lg bg-navy-50 p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="text-xs font-semibold text-navy-700">{t("clk_title")}</span>
        <span className="text-xs text-slate-400">{t("clk_hint")}</span>
      </div>
      <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
        <ClockLine label={t("clk_local", { city: tzLabel(tz, now) })} clock={local} />
        <ClockLine label={t("clk_korea")} clock={korea} />
      </div>
    </div>
  );
}

function ClockLine({ label, clock }: { label: string; clock: Clock }) {
  const t = useT();
  const tone =
    clock.state === "open" ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600";
  const text = clock.state === "open" ? t("clk_open") : clock.state === "weekend" ? t("clk_weekend") : t("clk_closed");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-slate-500">{label}</span>
      <b className="text-navy-900">{clock.time}</b>
      <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>{text}</span>
    </div>
  );
}

// N7 담당자 변경 안내문: 넘겨받은 고객사에서만 보입니다. 앱이 보내지 않고 복사만 합니다.
function NoticeCard({
  company,
  teamName,
  newOwner,
  prevOwner,
}: {
  company: Company;
  teamName: string;
  newOwner: string;
  prevOwner: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<NoticeLang>("ko");
  const [copy, setCopy] = useState<"idle" | "done" | "fail">("idle");
  const text = buildNotice(lang, { company, teamName, newOwner, prevOwner });
  const box = useRef<HTMLTextAreaElement>(null);

  async function doCopy() {
    try {
      await navigator.clipboard.writeText(text);
      return setCopy("done");
    } catch {
      // 클립보드 권한이 없는 브라우저: 글을 선택해 예전 방식으로 복사를 한 번 더 시도합니다
      box.current?.select();
      setCopy(document.execCommand?.("copy") ? "done" : "fail");
    }
  }

  return (
    <section className="mt-3 rounded-xl border border-navy-100 bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-navy-900">{t("nt_title")}</h2>
        <button
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="shrink-0 rounded-lg border border-navy-600 px-2.5 py-1 text-xs font-medium text-navy-700 hover:bg-navy-50"
        >
          {open ? t("nt_hide") : t("nt_show")}
        </button>
      </div>
      {open && (
        <>
          <p className="mt-1 text-xs text-slate-500">{t("nt_hint")}</p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-sm">
              <span className="text-slate-500">{t("nt_lang")}</span>
              <select
                value={lang}
                onChange={(e) => {
                  setLang(e.target.value as NoticeLang);
                  setCopy("idle");
                }}
                className="rounded-lg border border-navy-100 bg-white px-2 py-1 text-base sm:text-sm"
              >
                <option value="ko">한국어</option>
                <option value="en">English</option>
              </select>
            </label>
            <button
              onClick={doCopy}
              className="rounded-lg bg-navy-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-navy-900"
            >
              {copy === "done" ? t("nt_copied") : t("nt_copy")}
            </button>
          </div>
          <textarea
            ref={box}
            readOnly
            value={text}
            dir="auto"
            rows={10}
            className="mt-2 w-full rounded-lg border border-navy-100 bg-slate-50 p-2 text-sm leading-relaxed"
          />
          {copy === "fail" && <p className="mt-1 text-sm text-rose-700">{t("nt_copyErr")}</p>}
          {lang === "en" && <p className="mt-1 text-xs text-slate-400">{t("nt_dataNote")}</p>}
        </>
      )}
    </section>
  );
}

// N1 3줄 요약: AI 요약을 먼저 시도하고, 키가 없거나 실패하면 최근 기록 3개로 대신 보여 줍니다.
function AiSummary({
  companyId,
  activities,
  nameOf,
}: {
  companyId: number;
  activities: Activity[];
  nameOf: (id: string | null) => string;
}) {
  const t = useT();
  const [state, setState] = useState<
    { kind: "idle" } | { kind: "loading" } | { kind: "ai"; lines: string[] } | { kind: "rule"; lines: string[] }
  >({ kind: "idle" });

  if (activities.length === 0) return null;

  const ruleLines = () =>
    activities.slice(0, 3).map((a) => `${t.date(a.createdAt)} ${nameOf(a.authorId)}: ${a.content}`);

  async function run() {
    setState({ kind: "loading" });
    try {
      // 서버가 "누가 요청했는지" 확인할 수 있게 로그인 토큰을 함께 보냅니다
      const token = (await supabase?.auth.getSession())?.data.session?.access_token;
      const res = await fetch("/api/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ companyId, lang: t.lang }),
      });
      const json = (await res.json()) as { ok: boolean; lines?: string[] };
      if (json.ok && json.lines?.length) return setState({ kind: "ai", lines: json.lines });
    } catch (e) {
      console.error(e);
    }
    setState({ kind: "rule", lines: ruleLines() });
  }

  return (
    <section className="mt-3 rounded-xl border border-navy-100 bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-navy-900">{t("ai_title")}</h2>
        <button
          onClick={run}
          disabled={state.kind === "loading"}
          className="rounded-lg border border-navy-600 px-2.5 py-1 text-xs font-medium text-navy-700 hover:bg-navy-50 disabled:opacity-50"
        >
          {state.kind === "loading" ? t("ai_loading") : state.kind === "idle" ? t("ai_show") : t("ai_again")}
        </button>
      </div>
      {(state.kind === "ai" || state.kind === "rule") && (
        <>
          <ul className="mt-2 space-y-1 text-sm">
            {state.lines.map((l, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-navy-600">{i + 1}.</span>
                <span>{l}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-slate-400">
            {state.kind === "ai" ? t("ai_note") : t("ai_ruleNote")}
          </p>
        </>
      )}
    </section>
  );
}
