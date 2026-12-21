"use client";

import Link from "next/link";
import { useState } from "react";
import { authMessage, signIn, signUp, useSession } from "@/lib/auth";
import { checkInviteCode, createTeam, fetchMembers, getInviteCode, joinTeam, refreshProfile, useMyProfile, type Profile } from "@/lib/team";
import { useLoad } from "@/lib/useLoad";
import { ErrorBox, Loading } from "@/components/ui";

type Tab = "login" | "manager" | "staff";

const TABS: { key: Tab; label: string }[] = [
  { key: "login", label: "로그인" },
  { key: "manager", label: "관리자로 시작하기" },
  { key: "staff", label: "초대 코드로 가입" },
];

const input =
  "w-full rounded-lg border border-navy-100 bg-white px-3 py-2 text-base focus:border-navy-600 focus:outline-none sm:text-sm";
const primary =
  "w-full rounded-lg bg-navy-700 py-2.5 text-sm font-semibold text-white hover:bg-navy-900 disabled:opacity-50";

const validCode = (c: string) => /^[A-Za-z0-9]{6}$/.test(c.trim());

// 가입판 화면 ① 로그인·가입
export default function StartPage() {
  const session = useSession();
  const userId = session === undefined ? undefined : (session?.user.id ?? null);
  const { profile, error, refresh } = useMyProfile(userId);

  let body: React.ReactNode;
  if (session === undefined) body = <Loading />;
  else if (!session) body = <AuthForms />;
  else if (error) body = <ErrorBox message={error} onRetry={refresh} />;
  else if (profile === undefined) body = <Loading />;
  else if (profile === null) body = <ConnectTeam defaultName={session.user.user_metadata?.name ?? ""} userId={session.user.id} />;
  else body = <TeamHome profile={profile} />;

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

      {body}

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

// 3단계: 팀 정보 확인 화면. 4단계부터 관리자는 대시보드, 직원은 내 고객사로 바로 보냅니다.
function TeamHome({ profile }: { profile: Profile }) {
  const isManager = profile.role === "manager";
  const members = useLoad(fetchMembers, `members-${profile.teamId}`);
  const code = useLoad(() => (isManager ? getInviteCode() : Promise.resolve(null)), `code-${profile.id}`);
  const [copied, setCopied] = useState(false);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-navy-100 bg-white p-5">
        <p className="text-xs text-slate-500">우리 팀</p>
        <p className="text-lg font-semibold text-navy-900">{profile.teamName}</p>
        <p className="mt-1 text-sm text-slate-600">
          {profile.name} · {isManager ? "관리자" : "직원"}
        </p>

        {isManager && (
          <div className="mt-4 rounded-lg bg-navy-50 p-3">
            <p className="text-xs text-slate-600">직원에게 알려 줄 초대 코드</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="font-mono text-2xl font-bold tracking-[0.3em] text-navy-900">
                {code.data ?? (code.error ? "------" : "······")}
              </span>
              <button
                disabled={!code.data}
                onClick={async () => {
                  if (!code.data) return;
                  try {
                    await navigator.clipboard.writeText(code.data);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  } catch {
                    /* 복사가 막힌 브라우저에서는 코드를 직접 보고 적으면 됩니다 */
                  }
                }}
                className="shrink-0 rounded-lg border border-navy-100 bg-white px-3 py-1.5 text-xs text-navy-700 hover:bg-navy-50 disabled:opacity-50"
              >
                {copied ? "복사했어요" : "복사"}
              </button>
            </div>
            {code.error && <p className="mt-1 text-xs text-rose-700">초대 코드를 불러오지 못했어요.</p>}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-navy-100 bg-white p-5">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-semibold text-navy-900">팀원</p>
          <button onClick={members.reload} className="text-xs text-navy-600 hover:underline">
            새로고침
          </button>
        </div>
        {members.loading ? (
          <Loading />
        ) : members.error ? (
          <ErrorBox message="팀원을 불러오지 못했어요." onRetry={members.reload} />
        ) : (
          <ul className="divide-y divide-navy-50 text-sm">
            {members.data!.map((m) => (
              <li key={m.id} className="flex items-center justify-between py-2">
                <span className="text-navy-900">
                  {m.name}
                  {m.id === profile.id && <span className="ml-1 text-xs text-slate-400">(나)</span>}
                </span>
                <span className="text-xs text-slate-500">{m.role === "manager" ? "관리자" : "직원"}</span>
              </li>
            ))}
          </ul>
        )}
        {isManager && members.data?.length === 1 && code.data && (
          <p className="mt-2 text-xs text-slate-500">초대 코드 {code.data}를 직원에게 알려 주세요.</p>
        )}
        <p className="mt-3 text-xs text-slate-400">고객사 보드는 다음 단계에서 열립니다.</p>
      </div>
    </div>
  );
}

// 가입은 됐지만 팀이 아직 없는 계정 (예: 가입 직후 연결이 끊긴 경우)
function ConnectTeam({ defaultName, userId }: { defaultName: string; userId: string }) {
  const [mode, setMode] = useState<"manager" | "staff">("staff");
  const [name, setName] = useState(defaultName);
  const [teamName, setTeamName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError("이름을 적어 주세요.");
    if (mode === "manager" && !teamName.trim()) return setError("무역관(팀) 이름을 적어 주세요.");
    if (mode === "staff" && !validCode(code)) return setError("초대 코드를 다시 확인해 주세요.");
    setBusy(true);
    try {
      if (mode === "manager") await createTeam(name, teamName);
      else await joinTeam(name, code);
      await refreshProfile(userId);
    } catch (err) {
      console.error(err);
      setError(authMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-navy-100 bg-white p-5">
      <p className="text-sm text-slate-600">아직 팀이 없어요. 팀을 만들거나 초대 코드로 들어가세요.</p>
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-navy-50 p-1">
        {(["staff", "manager"] as const).map((m) => (
          <button
            type="button"
            key={m}
            onClick={() => setMode(m)}
            className={`rounded-md py-1.5 text-sm ${mode === m ? "bg-white font-medium text-navy-900 shadow-sm" : "text-slate-500"}`}
          >
            {m === "staff" ? "초대 코드로 들어가기" : "새 팀 만들기"}
          </button>
        ))}
      </div>
      <label className="block text-sm">
        <span className="text-slate-600">이름</span>
        <input value={name} onChange={(e) => setName(e.target.value)} className={`mt-1 ${input}`} />
      </label>
      {mode === "manager" ? (
        <label className="block text-sm">
          <span className="text-slate-600">무역관(팀) 이름</span>
          <input value={teamName} onChange={(e) => setTeamName(e.target.value)} placeholder="예: 가상 동남아 무역관" className={`mt-1 ${input}`} />
        </label>
      ) : (
        <label className="block text-sm">
          <span className="text-slate-600">초대 코드 (6자리)</span>
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} className={`mt-1 tracking-widest ${input}`} />
        </label>
      )}
      {error && <p className="text-sm text-rose-700">{error}</p>}
      <button type="submit" disabled={busy} className={primary}>
        {busy ? "잠시만요…" : mode === "manager" ? "팀 만들기" : "팀에 들어가기"}
      </button>
    </form>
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
    if (tab === "staff" && !validCode(code)) return setError("초대 코드를 다시 확인해 주세요.");
    setBusy(true);
    try {
      if (tab === "login") {
        await signIn(email, password);
      } else {
        // 직원: 계정을 만들기 전에 코드부터 확인해서, 팀 없는 계정이 생기지 않게 합니다.
        if (tab === "staff" && !(await checkInviteCode(code))) {
          setError("초대 코드를 다시 확인해 주세요.");
          return;
        }
        const session = await signUp(email, password, name);
        if (tab === "manager") await createTeam(name, teamName);
        else await joinTeam(name, code);
        await refreshProfile(session.user.id);
      }
      // 로그인되면 useSession이 바뀌어 화면이 자동으로 넘어갑니다.
    } catch (err) {
      console.error(err);
      setError(authMessage(err));
    } finally {
      setBusy(false);
    }
  }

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

        <button type="submit" disabled={busy} className={primary}>
          {busy ? "잠시만요…" : tab === "login" ? "로그인" : tab === "manager" ? "팀 만들고 시작하기" : "가입하고 들어가기"}
        </button>
      </form>
    </div>
  );
}
