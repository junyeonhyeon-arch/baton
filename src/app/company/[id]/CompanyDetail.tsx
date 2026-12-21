"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { COMPANIES, STAFF } from "@/lib/sample";
import { useCurrentUserId } from "@/lib/currentUser";
import { SignalDot, StageBadge } from "@/components/ui";

// 화면 ③ 고객사 상세 본문 (클라이언트). useParams 때문에 page.tsx에서 Suspense로 감쌉니다.
export default function CompanyDetail() {
  const { id } = useParams<{ id: string }>();
  const userId = useCurrentUserId();
  const company = COMPANIES.find((c) => c.id === Number(id));
  const isManager = STAFF.find((s) => s.id === userId)?.role === "manager";
  const backHref = isManager ? "/admin" : "/my";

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

  const owner = STAFF.find((s) => s.id === company.ownerId);

  return (
    <div className="mx-auto max-w-2xl">
      <Link href={backHref} className="text-sm text-navy-600 hover:underline">
        ← 목록으로
      </Link>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <SignalDot daysAgo={company.daysAgo} />
        <h1 className="text-2xl font-bold text-navy-900">{company.name}</h1>
        <StageBadge stage={company.stage} />
      </div>
      <p className="mt-1 text-sm text-slate-500">
        {company.product} · 담당 {owner?.name} · 마지막 기록 {company.daysAgo}일 전
      </p>

      {/* 인수인계 요약 박스 (F4) */}
      <section className="mt-5 rounded-xl border-2 border-navy-600 bg-navy-50 p-4">
        <h2 className="text-sm font-semibold text-navy-700">인수인계 요약</h2>
        <dl className="mt-2 space-y-1.5 text-sm">
          <div className="flex gap-2">
            <dt className="w-20 shrink-0 text-slate-500">현재 단계</dt>
            <dd className="font-medium">{company.stage}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="w-20 shrink-0 text-slate-500">다음 할 일</dt>
            <dd className="font-medium">{company.nextAction}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="w-20 shrink-0 text-slate-500">주의점</dt>
            <dd className="font-medium">{company.caution}</dd>
          </div>
        </dl>
      </section>

      {/* 기록 추가 폼 (F3) — 3단계에서 저장 연결 */}
      <section className="mt-5 rounded-xl border border-navy-100 bg-white p-4">
        <h2 className="text-sm font-semibold text-navy-900">기록 남기기</h2>
        <textarea
          disabled
          placeholder="예: 바이어와 통화, 견적 요청 받음 (3단계에서 저장 연결)"
          className="mt-2 h-20 w-full rounded-lg border border-navy-100 p-2 text-sm"
        />
        <button disabled className="mt-2 w-full rounded-lg bg-navy-700 py-2.5 text-sm font-semibold text-white opacity-50">
          기록 저장
        </button>
      </section>

      {/* 타임라인 (F3) */}
      <section className="mt-5">
        <h2 className="text-sm font-semibold text-navy-900">타임라인</h2>
        <p className="mt-2 rounded-xl border border-dashed border-navy-100 bg-white p-6 text-center text-sm text-slate-500">
          아직 기록이 없어요. 첫 기록을 남기면 다음 담당자에게도 그대로 전해져요.
        </p>
      </section>
    </div>
  );
}
