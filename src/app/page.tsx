"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { fetchCompanies, fetchStaff } from "@/lib/data";
import { useLoad } from "@/lib/useLoad";
import { setCurrentUserId } from "@/lib/currentUser";
import { Empty, ErrorBox, Loading } from "@/components/ui";

// 화면 ① 시작 (사용자 선택)
export default function StartPage() {
  const router = useRouter();
  const { data, error, loading, reload } = useLoad(
    () => Promise.all([fetchStaff(), fetchCompanies()]).then(([staff, companies]) => ({ staff, companies })),
    "start",
  );

  function choose(id: number, isManager: boolean) {
    setCurrentUserId(id);
    router.push(isManager ? "/admin" : "/my");
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-8 text-center">
        <p className="text-sm font-medium text-navy-600">고객사 인수인계 보드</p>
        <h1 className="mt-2 text-2xl font-bold leading-snug text-navy-900 sm:text-3xl">
          사람은 바뀌어도,
          <br />
          바통은 떨어뜨리지 않습니다
        </h1>
        <p className="mt-3 text-sm text-slate-500">누구로 시연할지 골라 주세요</p>
      </div>

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorBox message="사용자 목록을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요." onRetry={reload} />
      ) : !data || data.staff.length === 0 ? (
        <Empty>등록된 사용자가 없어요. 시연 데이터를 초기화해 주세요.</Empty>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.staff.map((s) => {
            const isManager = s.role === "manager";
            const count = data.companies.filter((c) => c.ownerId === s.id).length;
            return (
              <li key={s.id}>
                <button
                  onClick={() => choose(s.id, isManager)}
                  className={`w-full rounded-xl border p-4 text-left shadow-sm transition hover:border-navy-600 ${
                    isManager ? "border-navy-600 bg-navy-50" : "border-navy-100 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-semibold text-navy-900">{s.name}</span>
                    {s.status === "leaving" && (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs text-rose-700">퇴사 예정</span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-500">
                    {isManager ? "관리자 · 지사화사업 총괄" : `현지 전담직원 · 고객사 ${count}곳`}
                  </p>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-8 text-center">
        <Link href="/about" className="text-sm text-navy-600 underline-offset-4 hover:underline">
          이 앱이 왜 필요한가요? →
        </Link>
      </p>
    </div>
  );
}
