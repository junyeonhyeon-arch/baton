"use client";

import Link from "next/link";
import { useState } from "react";
import { authMessage, signIn, signOut, signUp, useSession } from "@/lib/auth";
import { Loading } from "@/components/ui";

type Tab = "login" | "manager" | "staff";

const TABS: { key: Tab; label: string }[] = [
  { key: "login", label: "로그인" },
  { key: "manager", label: "관리자로 시작하기" },
  { key: "staff", label: "초대 코드로 가입" },
];

// 가입판 화면 ① 로그인·가입
export default function StartPage() {
  const session = useSession();

  return (
    <div className="mx-auto max-w-md">
      <div className="mb-6 text-center">
        <p className="text-sm font-medium text-navy-600">고객사 인수인계 보드 · 가입판</p>
        <h1 className="mt-2 text-2xl font-bold leading-snug text-navy-900 sm:text-3xl">
          사람은 바뀌어도,
          <br />
          바통은 떨어뜨리지 않습니다
        </h1>
      </div>

      {session === undefined ? <Loading /> : session ? <SignedIn email={session.user.email ?? ""} name={session.user.user_metadata?.name} /> : <AuthForms />}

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

// 2단계: 로그인된 상태를 보여 줌. 3단계부터는 역할에 맞는 화면으로 바로 보냅니다.
function SignedIn({ email, name }: { email: string; name?: string }) {
  return (
    <div className="rounded-xl border border-navy-100 bg-white p-5 text-center">
      <p className="text-sm text-slate-500">로그인되어 있어요</p>
      <p className="mt-1 text-lg font-semibold text-navy-900">{name || email}</p>
      <p className="text-xs text-slate-400">{email}</p>
      <p className="mt-3 text-xs text-slate-500">팀과 역할 연결은 다음 단계에서 열립니다.</p>
      <button
        onClick={() => signOut()}
        className="mt-4 rounded-lg border border-navy-100 px-4 py-2 text-sm text-navy-700 hover:bg-navy-50"
      >
        로그아웃
      </button>
    </div>
  );
}

function AuthForms() {
  const [tab, setTab] = useState<Tab>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [teamName, setTeamName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim()) return setError("이메일을 적어 주세요.");
    if (password.length < 6) return setError("비밀번호는 6자 이상으로 정해 주세요.");
    if (tab !== "login" && !name.trim()) return setError("이름을 적어 주세요.");
    if (tab === "manager" && !teamName.trim()) return setError("무역관(팀) 이름을 적어 주세요.");
    if (tab === "staff" && !/^[A-Za-z0-9]{6}$/.test(code.trim())) return setError("초대 코드를 다시 확인해 주세요.");
    setBusy(true);
    try {
      if (tab === "login") await signIn(email, password);
      else await signUp(email, password, name);
      // 로그인되면 useSession이 바뀌어 화면이 자동으로 넘어갑니다.
    } catch (err) {
      console.error(err);
      setError(authMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const input =
    "w-full rounded-lg border border-navy-100 bg-white px-3 py-2 text-base focus:border-navy-600 focus:outline-none sm:text-sm";

  return (
    <div className="rounded-xl border border-navy-100 bg-white p-5">
      <div role="tablist" className="mb-4 grid grid-cols-3 gap-1 rounded-lg bg-navy-50 p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => {
              setTab(t.key);
              setError(null);
            }}
            className={`rounded-md px-2 py-1.5 text-xs font-medium sm:text-sm ${
              tab === t.key ? "bg-white text-navy-900 shadow-sm" : "text-slate-500"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="space-y-3">
        {tab !== "login" && (
          <label className="block text-sm">
            <span className="text-slate-600">이름</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={`mt-1 ${input}`} />
          </label>
        )}
        {tab === "manager" && (
          <label className="block text-sm">
            <span className="text-slate-600">무역관(팀) 이름</span>
            <input
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="예: 가상 동남아 무역관"
              className={`mt-1 ${input}`}
            />
          </label>
        )}
        {tab === "staff" && (
          <label className="block text-sm">
            <span className="text-slate-600">초대 코드 (6자리)</span>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={6}
              placeholder="관리자에게 받은 코드"
              className={`mt-1 tracking-widest ${input}`}
            />
          </label>
        )}
        <label className="block text-sm">
          <span className="text-slate-600">이메일</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className={`mt-1 ${input}`} />
        </label>
        <label className="block text-sm">
          <span className="text-slate-600">비밀번호 (6자 이상)</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={tab === "login" ? "current-password" : "new-password"}
            className={`mt-1 ${input}`}
          />
        </label>

        {tab !== "login" && (
          <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
            학생 제안용 콘셉트예요. 실제 고객사 정보를 입력하지 마세요.
          </p>
        )}
        {error && <p className="text-sm text-rose-700">{error}</p>}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-navy-700 py-2.5 text-sm font-semibold text-white hover:bg-navy-900 disabled:opacity-50"
        >
          {busy ? "잠시만요…" : tab === "login" ? "로그인" : tab === "manager" ? "팀 만들고 시작하기" : "가입하고 들어가기"}
        </button>
      </form>
    </div>
  );
}
