"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { signOut, useSession } from "@/lib/auth";
import { useMyProfile } from "@/lib/team";

// 로그인 없이 볼 수 있는 화면 (PRD-auth 6장)
const PUBLIC_PATHS = ["/", "/about"];

export default function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const session = useSession();
  const { profile } = useMyProfile(session === undefined ? undefined : (session?.user.id ?? null));
  const name = profile?.name || (session?.user.user_metadata?.name as string | undefined) || session?.user.email;

  // 로그인하지 않고 다른 화면 주소로 들어오면 로그인 화면으로 보냅니다.
  useEffect(() => {
    if (session === null && !PUBLIC_PATHS.includes(pathname)) router.replace("/");
  }, [session, pathname, router]);

  return (
    <header className="sticky top-0 z-10 border-b border-navy-100 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Link href="/" className="flex items-baseline gap-1.5">
          <span className="text-lg font-bold text-navy-900">바통</span>
          <span className="text-xs font-medium tracking-wide text-navy-600">Baton</span>
          <span className="ml-1 rounded bg-navy-50 px-1.5 py-0.5 text-[10px] font-semibold text-navy-700">가입판</span>
        </Link>
        {session ? (
          <div className="flex min-w-0 items-center gap-2 text-sm">
            {profile?.role === "manager" && (
              <nav className="flex shrink-0 gap-2 text-xs">
                <Link href="/admin" className={pathname === "/admin" ? "font-semibold text-navy-900" : "text-navy-600 hover:underline"}>
                  대시보드
                </Link>
                <Link href="/my" className={pathname === "/my" ? "font-semibold text-navy-900" : "text-navy-600 hover:underline"}>
                  내 고객사
                </Link>
              </nav>
            )}
            {/* 휴대폰에서 관리자는 메뉴가 더 중요하므로 이름을 숨깁니다 */}
            <span className={`min-w-0 truncate text-slate-600 ${profile?.role === "manager" ? "hidden sm:inline" : ""}`}>
              {profile?.teamName && <span className="mr-1 hidden text-xs sm:inline">{profile.teamName} ·</span>}
              <b className="text-navy-900">{name}</b>
              {profile && <span className="ml-1 text-xs">({profile.role === "manager" ? "관리자" : "직원"})</span>}
            </span>
            <button
              onClick={async () => {
                await signOut();
                router.push("/");
              }}
              className="shrink-0 rounded-lg border border-navy-100 px-2.5 py-1.5 text-xs text-navy-700 hover:bg-navy-50"
            >
              로그아웃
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
