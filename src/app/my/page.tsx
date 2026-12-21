"use client";

import Link from "next/link";
import { COMPANIES, STAFF, signalOf, type Signal } from "@/lib/sample";
import { useCurrentUserId } from "@/lib/currentUser";
import { CompanyCard, PageTitle } from "@/components/ui";

const ORDER: Record<Signal, number> = { red: 0, yellow: 1, green: 2 };

// 화면 ② 내 고객사 목록
export default function MyCompaniesPage() {
  const userId = useCurrentUserId();
  const user = STAFF.find((s) => s.id === userId);

  if (!user) {
    return (
      <p className="text-center text-slate-500">
        먼저 사용자를 골라 주세요.{" "}
        <Link href="/" className="text-navy-600 underline">
          시작 화면으로
        </Link>
      </p>
    );
  }

  const mine = COMPANIES.filter((c) => c.ownerId === user.id).sort(
    (a, b) => ORDER[signalOf(a.daysAgo)] - ORDER[signalOf(b.daysAgo)],
  );
  const count = (s: Signal) => mine.filter((c) => signalOf(c.daysAgo) === s).length;

  return (
    <div>
      <PageTitle title={`${user.name} 님의 고객사 ${mine.length}곳`} sub="급한 고객사(빨강)부터 보여 드려요" />
      <div className="mb-4 flex gap-4 text-sm">
        <span>🔴 {count("red")}</span>
        <span>🟡 {count("yellow")}</span>
        <span>🟢 {count("green")}</span>
      </div>

      {mine.length === 0 ? (
        <p className="rounded-xl border border-dashed border-navy-100 bg-white p-8 text-center text-slate-500">
          아직 맡은 고객사가 없어요. 관리자에게 배정을 요청하세요.
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {mine.map((c) => (
            <li key={c.id}>
              <CompanyCard company={c} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
