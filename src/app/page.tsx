"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { authMessage, signIn, signUp, useSession } from "@/lib/auth";
import { checkInviteCode, createTeam, joinTeam, refreshProfile, useMyProfile, type Profile } from "@/lib/team";
import { ErrorBox, Loading } from "@/components/ui";
import { useT } from "@/lib/i18n";
import type { MsgKey } from "@/lib/i18n/ko";

type Tab = "login" | "manager" | "staff";

const TABS: { key: Tab; label: MsgKey }[] = [
  { key: "login", label: "tab_login" },
  { key: "manager", label: "tab_manager" },
  { key: "staff", label: "tab_staff" },
];

const input =
  "w-full rounded-lg border border-navy-100 bg-white px-3 py-2 text-base focus:border-navy-600 focus:outline-none sm:text-sm";
const primary =
  "w-full rounded-lg bg-navy-700 py-2.5 text-sm font-semibold text-white hover:bg-navy-900 disabled:opacity-50";

const validCode = (c: string) => /^[A-Za-z0-9]{6}$/.test(c.trim());

// 가입판 화면 ① 로그인·가입
export default function StartPage() {
  const t = useT();
  const session = useSession();
  const userId = session === undefined ? undefined : (session?.user.id ?? null);
  const { profile, error, refresh } = useMyProfile(userId);

  let body: React.ReactNode;
  if (session === undefined) body = <Loading />;
  else if (!session) body = <AuthForms />;
  else if (error) body = <ErrorBox message={error} onRetry={refresh} />;
  else if (profile === undefined) body = <Loading />;
  else if (profile === null) body = <ConnectTeam defaultName={session.user.user_metadata?.name ?? ""} userId={session.user.id} />;
  else body = <GoHome profile={profile} />;

  return (
    <div className="mx-auto max-w-md">
      <div className="mb-6 text-center">
        <p className="text-sm font-medium text-navy-600">{t("start_kicker")}</p>
        <h1 className="mt-2 text-2xl font-bold leading-snug text-navy-900 sm:text-3xl">
          {t("start_title1")}
          <br />
          {t("start_title2")}
        </h1>
      </div>

      {body}

      <p className="mt-6 text-center text-sm">
        <Link href="/about" className="text-navy-600 hover:underline">
          {t("start_why")}
        </Link>
      </p>
      <p className="mt-2 text-center text-xs text-slate-400">
        {t("start_demo")}{" "}
        <a href="https://baton-black.vercel.app" className="underline">
          baton-black.vercel.app
        </a>
      </p>
    </div>
  );
}

// 로그인 + 팀이 있으면 역할에 맞는 화면으로 바로 보냄 (관리자 → 대시보드, 직원 → 내 고객사)
function GoHome({ profile }: { profile: Profile }) {
  const router = useRouter();
  useEffect(() => {
    router.replace(profile.role === "manager" ? "/admin" : "/my");
  }, [profile.role, router]);
  return <Loading />;
}

// 가입은 됐지만 팀이 아직 없는 계정 (예: 가입 직후 연결이 끊긴 경우)
function ConnectTeam({ defaultName, userId }: { defaultName: string; userId: string }) {
  const t = useT();
  const [mode, setMode] = useState<"manager" | "staff">("staff");
  const [name, setName] = useState(defaultName);
  const [teamName, setTeamName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MsgKey | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError("v_name");
    if (mode === "manager" && !teamName.trim()) return setError("v_teamName");
    if (mode === "staff" && !validCode(code)) return setError("err_invalidCode");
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
      <p className="text-sm text-slate-600">{t("connect_intro")}</p>
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-navy-50 p-1">
        {(["staff", "manager"] as const).map((m) => (
          <button
            type="button"
            key={m}
            onClick={() => setMode(m)}
            className={`rounded-md py-1.5 text-sm ${mode === m ? "bg-white font-medium text-navy-900 shadow-sm" : "text-slate-500"}`}
          >
            {t(m === "staff" ? "connect_byCode" : "connect_newTeam")}
          </button>
        ))}
      </div>
      <label className="block text-sm">
        <span className="text-slate-600">{t("f_name")}</span>
        <input value={name} onChange={(e) => setName(e.target.value)} className={`mt-1 ${input}`} />
      </label>
      {mode === "manager" ? (
        <label className="block text-sm">
          <span className="text-slate-600">{t("f_teamName")}</span>
          <input value={teamName} onChange={(e) => setTeamName(e.target.value)} placeholder={t("f_teamPh")} className={`mt-1 ${input}`} />
        </label>
      ) : (
        <label className="block text-sm">
          <span className="text-slate-600">{t("f_code")}</span>
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} className={`mt-1 tracking-widest ${input}`} />
        </label>
      )}
      {error && <p className="text-sm text-rose-700">{t(error)}</p>}
      <button type="submit" disabled={busy} className={primary}>
        {busy ? t("wait") : t(mode === "manager" ? "btn_createTeam" : "btn_enterTeam")}
      </button>
    </form>
  );
}

function AuthForms() {
  const t = useT();
  const [tab, setTab] = useState<Tab>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [teamName, setTeamName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MsgKey | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim()) return setError("v_email");
    if (password.length < 6) return setError("err_weakPassword");
    if (tab !== "login" && !name.trim()) return setError("v_name");
    if (tab === "manager" && !teamName.trim()) return setError("v_teamName");
    if (tab === "staff" && !validCode(code)) return setError("err_invalidCode");
    setBusy(true);
    try {
      if (tab === "login") {
        await signIn(email, password);
      } else {
        // 직원: 계정을 만들기 전에 코드부터 확인해서, 팀 없는 계정이 생기지 않게 합니다.
        if (tab === "staff" && !(await checkInviteCode(code))) {
          setError("err_invalidCode");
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
        {TABS.map((tb) => (
          <button
            key={tb.key}
            role="tab"
            aria-selected={tab === tb.key}
            onClick={() => {
              setTab(tb.key);
              setError(null);
            }}
            className={`rounded-md px-2 py-1.5 text-xs font-medium sm:text-sm ${
              tab === tb.key ? "bg-white text-navy-900 shadow-sm" : "text-slate-500"
            }`}
          >
            {t(tb.label)}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="space-y-3">
        {tab !== "login" && (
          <label className="block text-sm">
            <span className="text-slate-600">{t("f_name")}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={`mt-1 ${input}`} />
          </label>
        )}
        {tab === "manager" && (
          <label className="block text-sm">
            <span className="text-slate-600">{t("f_teamName")}</span>
            <input
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder={t("f_teamPh")}
              className={`mt-1 ${input}`}
            />
          </label>
        )}
        {tab === "staff" && (
          <label className="block text-sm">
            <span className="text-slate-600">{t("f_code")}</span>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={6}
              placeholder={t("f_codePh")}
              className={`mt-1 tracking-widest ${input}`}
            />
          </label>
        )}
        <label className="block text-sm">
          <span className="text-slate-600">{t("f_email")}</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className={`mt-1 ${input}`} />
        </label>
        <label className="block text-sm">
          <span className="text-slate-600">{t("f_password")}</span>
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
            {t("noRealData")}
          </p>
        )}
        {error && <p className="text-sm text-rose-700">{t(error)}</p>}

        <button type="submit" disabled={busy} className={primary}>
          {busy ? t("wait") : t(tab === "login" ? "btn_login" : tab === "manager" ? "btn_createStart" : "btn_join")}
        </button>
      </form>
    </div>
  );
}
