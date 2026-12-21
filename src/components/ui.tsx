import Link from "next/link";
import { type Company, type Stage, SIGNAL_EMOJI, signalOf } from "@/lib/sample";

const STAGE_STYLE: Record<Stage, string> = {
  상담: "bg-slate-100 text-slate-700",
  샘플: "bg-sky-100 text-sky-800",
  견적: "bg-indigo-100 text-indigo-800",
  계약: "bg-emerald-100 text-emerald-800",
};

export function StageBadge({ stage }: { stage: Stage }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STAGE_STYLE[stage]}`}>{stage}</span>;
}

export function SignalDot({ daysAgo }: { daysAgo: number }) {
  return <span aria-label={signalOf(daysAgo)}>{SIGNAL_EMOJI[signalOf(daysAgo)]}</span>;
}

export function CompanyCard({ company, isNew = false }: { company: Company; isNew?: boolean }) {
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
          {isNew && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">새로 받음</span>}
        </div>
        <p className="mt-0.5 truncate text-sm text-slate-500">
          {company.product} · 다음 할 일: {company.nextAction}
        </p>
      </div>
      <span className="shrink-0 text-xs text-slate-400">{company.daysAgo}일 전</span>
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
