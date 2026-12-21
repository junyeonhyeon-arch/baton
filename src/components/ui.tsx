import Link from "next/link";
import { type Company, type Stage, SIGNAL_EMOJI, signalOf } from "@/lib/types";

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

// N2 첫 연락 체크: 넘겨받고 7일 안에 첫 기록을 남기면 '인수 완료'
export function NewBadge({ daysLeft }: { daysLeft?: number | null }) {
  const late = daysLeft != null && daysLeft < 0;
  const label = daysLeft == null ? "" : late ? ` · ${-daysLeft}일 지남` : daysLeft === 0 ? " · 오늘까지" : ` · ${daysLeft}일 남음`;
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-medium ${late ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800"}`}
      title="넘겨받고 7일 안에 첫 기록을 남겨 주세요"
    >
      새로 받음{label}
    </span>
  );
}

export function DoneBadge() {
  return <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">인수 완료</span>;
}

export function HandoverBadge({ company }: { company: Company }) {
  if (company.isNewHandover) return <NewBadge daysLeft={company.handoverDaysLeft} />;
  if (company.previousOwnerId !== null) return <DoneBadge />;
  return null;
}

export function CompanyCard({ company }: { company: Company }) {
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
        <p className="mt-0.5 line-clamp-2 text-sm text-slate-600">→ {company.nextAction || "다음 할 일 없음"}</p>
      </div>
      <span className="shrink-0 text-xs text-slate-400">{company.daysAgo === 0 ? "오늘" : `${company.daysAgo}일 전`}</span>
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
  return <p className="py-10 text-center text-sm text-slate-400">불러오는 중…</p>;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-center text-sm text-rose-800">
      <p>{message}</p>
      <button onClick={onRetry} className="mt-3 rounded-lg bg-rose-600 px-4 py-2 font-semibold text-white">
        다시 시도
      </button>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-navy-100 bg-white p-8 text-center text-sm text-slate-500">{children}</p>
  );
}

export function NeedUser() {
  return (
    <p className="text-center text-slate-500">
      먼저 사용자를 골라 주세요.{" "}
      <Link href="/" className="text-navy-600 underline">
        시작 화면으로
      </Link>
    </p>
  );
}
