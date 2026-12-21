"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n";
import { type Company, type Stage, SIGNAL_EMOJI, signalOf } from "@/lib/types";

const STAGE_STYLE: Record<Stage, string> = {
  상담: "bg-slate-100 text-slate-700",
  샘플: "bg-sky-100 text-sky-800",
  견적: "bg-indigo-100 text-indigo-800",
  계약: "bg-emerald-100 text-emerald-800",
};

export function StageBadge({ stage }: { stage: Stage }) {
  const t = useT();
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STAGE_STYLE[stage]}`}>{t.stage(stage)}</span>;
}

export function SignalDot({ daysAgo }: { daysAgo: number }) {
  return <span aria-label={signalOf(daysAgo)}>{SIGNAL_EMOJI[signalOf(daysAgo)]}</span>;
}

// N2 첫 연락 체크: 넘겨받고 7일 안에 첫 기록을 남기면 '인수 완료'
export function NewBadge({ daysLeft }: { daysLeft?: number | null }) {
  const t = useT();
  const late = daysLeft != null && daysLeft < 0;
  const label =
    daysLeft == null ? t("newLeft", { n: 7 }) : late ? t("newLate", { n: -daysLeft }) : daysLeft === 0 ? t("newToday") : t("newLeft", { n: daysLeft });
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-medium ${late ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800"}`}
      title={t("newHint")}
    >
      {label}
    </span>
  );
}

export function DoneBadge() {
  const t = useT();
  return <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">{t("handoverDone")}</span>;
}

export function HandoverBadge({ company }: { company: Company }) {
  if (company.isNewHandover) return <NewBadge daysLeft={company.handoverDaysLeft} />;
  if (company.previousOwnerId !== null) return <DoneBadge />;
  return null;
}

// 다음 할 일 마감 표시 (N5): 지났으면 빨강, 2일 안이면 주황, 그 밖에는 회색
export function DueBadge({ daysLeft }: { daysLeft: number | null }) {
  const t = useT();
  if (daysLeft === null) return null;
  const tone =
    daysLeft < 0 ? "bg-rose-100 text-rose-800" : daysLeft <= 2 ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-600";
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>{t.due(daysLeft)}</span>;
}

export function CompanyCard({ company }: { company: Company }) {
  const t = useT();
  return (
    <Link
      href={`/company/${company.id}`}
      className="flex items-center gap-3 rounded-xl border border-navy-100 bg-white p-4 shadow-sm transition hover:border-navy-600"
    >
      <span className="text-2xl">
        <SignalDot daysAgo={company.daysAgo} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-navy-900">{company.name}</span>
          <StageBadge stage={company.stage} />
          <HandoverBadge company={company} />
        </div>
        <p className="mt-0.5 truncate text-xs text-slate-400">{company.product}</p>
        <p className="mt-0.5 line-clamp-2 text-sm text-slate-600">
          {t.dir === "rtl" ? "←" : "→"} {company.nextAction || t("noNextAction")}{" "}
          <DueBadge daysLeft={company.nextAction ? company.dueDaysLeft : null} />
        </p>
      </div>
      <span className="shrink-0 text-xs text-slate-400">{t.ago(company.daysAgo)}</span>
    </Link>
  );
}

export function PageTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-5">
      <h1 className="text-2xl font-bold text-navy-900">{title}</h1>
      {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
    </div>
  );
}

export function Loading() {
  const t = useT();
  return <p className="py-10 text-center text-sm text-slate-400">{t("loading")}</p>;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry: () => void }) {
  const t = useT();
  return (
    <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-center text-sm text-rose-800">
      <p>{t.any(message)}</p>
      <button onClick={onRetry} className="mt-3 rounded-lg bg-rose-600 px-4 py-2 font-semibold text-white">
        {t("retry")}
      </button>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-navy-100 bg-white p-8 text-center text-sm text-slate-500">{children}</p>
  );
}
