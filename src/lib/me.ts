"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSession } from "./auth";
import { useMyProfile, type Profile } from "./team";

// 로그인한 사람 + 팀 정보. 화면마다 역할을 확인하고, 맞지 않으면 알맞은 화면으로 보냅니다.
// - 로그인 안 함: 헤더가 첫 화면으로 보냄
// - 팀 없음: 첫 화면(팀 연결)으로
// - need="manager"인데 직원: 내 고객사로
export function useMe(need?: "manager"): { profile: Profile | null; error: string | null; retry: () => void } {
  const router = useRouter();
  const session = useSession();
  const { profile, error, refresh } = useMyProfile(session === undefined ? undefined : (session?.user.id ?? null));

  const redirect = profile === null ? "/" : need === "manager" && profile?.role === "staff" ? "/my" : null;
  useEffect(() => {
    if (session && redirect) router.replace(redirect);
  }, [session, redirect, router]);

  const ready = session && profile && !redirect ? profile : null;
  return { profile: ready, error, retry: refresh };
}
