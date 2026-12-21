"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { fetchStaff } from "@/lib/data";
import { useLoad } from "@/lib/useLoad";
import { setCurrentUserId, useCurrentUserId } from "@/lib/currentUser";

export default function Header() {
  const router = useRouter();
  const userId = useCurrentUserId();
  const { data: staff } = useLoad(fetchStaff, "staff");
  const user = staff?.find((s) => s.id === userId);

  return (
    <header className="sticky top-0 z-10 border-b border-navy-100 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Link href="/" className="flex items-baseline gap-1.5">
          <span className="text-lg font-bold text-navy-900">바통</span>
          <span className="text-xs font-medium tracking-wide text-navy-600">Baton</span>
          <span className="ml-1 rounded bg-navy-50 px-1.5 py-0.5 text-[10px] font-semibold text-navy-700">가입판</span>
        </Link>
        {user ? (
          <div className="flex items-center gap-2 text-sm">
            <span className="text-slate-600">
              <b className="text-navy-900">{user.name}</b>
              <span className="ml-1 text-xs">({user.role === "manager" ? "관리자" : "직원"})</span>
            </span>
            <button
              onClick={() => {
                setCurrentUserId(null);
                router.push("/");
              }}
              className="rounded-lg border border-navy-100 px-2.5 py-1.5 text-xs text-navy-700 hover:bg-navy-50"
            >
              사용자 바꾸기
            </button>
          </div>
        ) : (
          <Link href="/about" className="text-sm text-navy-600 hover:underline">
            소개
          </Link>
        )}
      </div>
    </header>
  );
}
