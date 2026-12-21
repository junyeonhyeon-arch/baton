"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

// 가입판 화면 ① 로그인·가입 (1단계: 자리만 잡아 둠. 로그인·가입 폼은 2단계에서 만듭니다)
export default function StartPage() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const [status, setStatus] = useState<"checking" | "ok" | "fail">(url && key ? "checking" : "fail");

  // Supabase(baton-auth)에 실제로 연결되는지 확인합니다. 공개용 키만 씁니다.
  useEffect(() => {
    if (!url || !key) return;
    fetch(`${url}/auth/v1/health`, { headers: { apikey: key } })
      .then((r) => setStatus(r.ok ? "ok" : "fail"))
      .catch(() => setStatus("fail"));
  }, [url, key]);

  return (
    <div className="mx-auto max-w-md">
      <div className="mb-8 text-center">
        <p className="text-sm font-medium text-navy-600">고객사 인수인계 보드 · 가입판</p>
        <h1 className="mt-2 text-2xl font-bold leading-snug text-navy-900 sm:text-3xl">
          사람은 바뀌어도,
          <br />
          바통은 떨어뜨리지 않습니다
        </h1>
      </div>

      <div className="rounded-xl border border-navy-100 bg-white p-5 text-center">
        <p className="text-sm text-slate-600">로그인과 가입은 다음 단계에서 열립니다.</p>
        <p className="mt-3 text-sm">
          {status === "checking" && <span className="text-slate-400">데이터베이스 연결 확인 중…</span>}
          {status === "ok" && <span className="font-medium text-emerald-700">데이터베이스에 연결되었어요</span>}
          {status === "fail" && <span className="font-medium text-rose-700">데이터베이스에 연결하지 못했어요</span>}
        </p>
      </div>

      <p className="mt-6 text-center text-sm">
        <Link href="/about" className="text-navy-600 hover:underline">
          이 앱이 왜 필요한가요? →
        </Link>
      </p>
      <p className="mt-2 text-center text-xs text-slate-400">
        발표용 시연판:{" "}
        <a href="https://baton-black.vercel.app" className="underline">
          baton-black.vercel.app
        </a>
      </p>
    </div>
  );
}
