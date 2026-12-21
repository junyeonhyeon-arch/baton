"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { addActivity, fetchActivities, fetchCompany, fetchStaff } from "@/lib/data";
import { useLoad } from "@/lib/useLoad";
import { useMe } from "@/lib/me";
import { supabase } from "@/lib/supabase";
import { authMessage } from "@/lib/auth";
import { STAGES, type Activity, type Company, type Stage } from "@/lib/types";
import { ErrorBox, HandoverBadge, Loading, SignalDot, StageBadge } from "@/components/ui";

// 화면 ③ 고객사 상세 본문 (클라이언트). useParams 때문에 page.tsx에서 Suspense로 감쌉니다.
export default function CompanyDetail() {
  const { id } = useParams<{ id: string }>();
  const companyId = Number(id);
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
  if (error && !data) return <ErrorBox message="고객사 정보를 불러오지 못했어요." onRetry={reload} />;
  if (!data) return null;

  const isManager = user.role === "manager";
  const backHref = isManager ? "/admin" : "/my";
  const { company, activities, staff } = data;
  const nameOf = (sid: string | null) => staff.find((s) => s.id === sid)?.name ?? "알 수 없음";

  if (!company) {
    return (
      <p className="text-center text-slate-500">
        찾는 고객사가 없어요.{" "}
        <Link href={backHref} className="text-navy-600 underline">
          목록으로
        </Link>
      </p>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link href={backHref} className="text-sm text-navy-600 hover:underline">
        ← 목록으로
      </Link>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <SignalDot daysAgo={company.daysAgo} />
        <h1 className="text-2xl font-bold text-navy-900">{company.name}</h1>
        <StageBadge stage={company.stage} />
        <HandoverBadge company={company} />
      </div>
      <p className="mt-1 text-sm text-slate-500">
        {company.product} · 담당 {nameOf(company.ownerId)} · 마지막 기록{" "}
        {company.daysAgo === 0 ? "오늘" : `${company.daysAgo}일 전`}
      </p>

      {/* 인수인계 요약 박스 (F4) */}
      <section className="mt-5 rounded-xl border-2 border-navy-600 bg-navy-50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-navy-700">인수인계 요약</h2>
          {company.previousOwnerId && (
            <span className="text-xs text-navy-600">{nameOf(company.previousOwnerId)}에게서 넘겨받음</span>
          )}
        </div>
        <dl className="mt-2 space-y-1.5 text-sm">
          <Row label="현재 단계" value={company.stage} />
          <Row label="다음 할 일" value={company.nextAction || "없음"} />
          <Row label="주의점" value={company.caution || "없음"} />
        </dl>
      </section>

      <AiSummary key={activities.length} companyId={company.id} activities={activities} nameOf={nameOf} />

      {company.ownerId === user.id || isManager ? (
        <ActivityForm company={company} onSaved={reload} />
      ) : (
        <p className="mt-5 rounded-xl border border-dashed border-navy-100 bg-white p-4 text-center text-sm text-slate-500">
          담당자만 기록을 남길 수 있어요.
        </p>
      )}

      {/* 타임라인 (F3) */}
      <section className="mt-5">
        <h2 className="text-sm font-semibold text-navy-900">타임라인 ({activities.length})</h2>
        {activities.length === 0 ? (
          <p className="mt-2 rounded-xl border border-dashed border-navy-100 bg-white p-6 text-center text-sm text-slate-500">
            아직 기록이 없어요. 첫 기록을 남기면 다음 담당자에게도 그대로 전해져요.
          </p>
        ) : (
          <ol className="mt-2 space-y-2 border-l-2 border-navy-100 pl-4">
            {activities.map((a) => (
              <li key={a.id} className="relative rounded-xl border border-navy-100 bg-white p-3">
                <span className="absolute -left-[23px] top-4 h-3 w-3 rounded-full border-2 border-white bg-navy-600" />
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>{formatDate(a.createdAt)}</span>
                  <span>·</span>
                  <span className="font-medium text-slate-700">{nameOf(a.authorId)}</span>
                  <StageBadge stage={a.stageAfter} />
                </div>
                <p className="mt-1 text-sm">{a.content}</p>
                {a.nextAction && <p className="mt-1 text-xs text-navy-600">→ 다음 할 일: {a.nextAction}</p>}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-2">
      <dt className="w-20 shrink-0 text-slate-500">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

// 기록 추가 폼 (F3)
function ActivityForm({ company, onSaved }: { company: Company; onSaved: () => void }) {
  const [content, setContent] = useState("");
  const [stage, setStage] = useState<Stage>(company.stage);
  const [nextAction, setNextAction] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) {
      setMessage({ ok: false, text: "기록 내용을 한 줄 이상 적어 주세요." });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      await addActivity({ companyId: company.id, content: content.trim(), stage, nextAction: nextAction.trim() });
      setMessage({ ok: true, text: "저장했어요. 요약과 타임라인에 바로 반영됐어요." });
      setContent("");
      setNextAction("");
      onSaved();
    } catch (err) {
      console.error(err);
      const msg = (err as { message?: string })?.message;
      setMessage({
        ok: false,
        text:
          msg === "owner_only"
            ? "담당자만 기록을 남길 수 있어요."
            : msg === "manager_only"
              ? authMessage(err)
              : "저장하지 못했어요. 입력한 내용은 그대로 있으니 다시 눌러 주세요.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="mt-5 rounded-xl border border-navy-100 bg-white p-4">
      <h2 className="text-sm font-semibold text-navy-900">기록 남기기</h2>
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="예: 바이어와 통화, 피드백 받음. 견적 요청"
        className="mt-2 h-20 w-full rounded-lg border border-navy-100 p-2 text-base sm:text-sm focus:border-navy-600 focus:outline-none"
      />
      <div className="mt-2 grid gap-2 sm:grid-cols-[auto_1fr]">
        <label className="flex items-center gap-2 text-sm">
          <span className="shrink-0 text-slate-500">진행 단계</span>
          <select
            value={stage}
            onChange={(e) => setStage(e.target.value as Stage)}
            className="rounded-lg border border-navy-100 bg-white px-2 py-1.5 text-base sm:text-sm"
          >
            {STAGES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <input
          value={nextAction}
          onChange={(e) => setNextAction(e.target.value)}
          placeholder="다음 할 일 (예: 3일 뒤 견적서 발송)"
          className="rounded-lg border border-navy-100 px-2 py-1.5 text-base sm:text-sm focus:border-navy-600 focus:outline-none"
        />
      </div>
      <button
        type="submit"
        disabled={saving}
        className="mt-3 w-full rounded-lg bg-navy-700 py-2.5 text-sm font-semibold text-white hover:bg-navy-900 disabled:opacity-50"
      >
        {saving ? "저장 중…" : "기록 저장"}
      </button>
      {message && <p className={`mt-2 text-center text-sm ${message.ok ? "text-emerald-700" : "text-rose-700"}`}>{message.text}</p>}
    </form>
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
  const [state, setState] = useState<
    { kind: "idle" } | { kind: "loading" } | { kind: "ai"; lines: string[] } | { kind: "rule"; lines: string[] }
  >({ kind: "idle" });

  if (activities.length === 0) return null;

  const ruleLines = () =>
    activities.slice(0, 3).map((a) => `${formatDate(a.createdAt)} ${nameOf(a.authorId)}: ${a.content}`);

  async function run() {
    setState({ kind: "loading" });
    try {
      // 서버가 "누가 요청했는지" 확인할 수 있게 로그인 토큰을 함께 보냅니다
      const token = (await supabase?.auth.getSession())?.data.session?.access_token;
      const res = await fetch("/api/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ companyId }),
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
        <h2 className="text-sm font-semibold text-navy-900">3줄 요약</h2>
        <button
          onClick={run}
          disabled={state.kind === "loading"}
          className="rounded-lg border border-navy-600 px-2.5 py-1 text-xs font-medium text-navy-700 hover:bg-navy-50 disabled:opacity-50"
        >
          {state.kind === "loading" ? "요약 중…" : state.kind === "idle" ? "요약 보기" : "다시 요약"}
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
            {state.kind === "ai"
              ? "AI가 기록을 읽고 만든 요약이에요. 원문은 아래 타임라인에서 확인하세요."
              : "AI 요약을 쓸 수 없어 최근 기록 3개를 보여 드려요."}
          </p>
        </>
      )}
    </section>
  );
}
