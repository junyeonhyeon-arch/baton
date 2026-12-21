"use client";

import { useState } from "react";
import { regenerateInviteCode, setStaffStatus } from "@/lib/data";
import { getInviteCode } from "@/lib/team";
import { useLoad } from "@/lib/useLoad";
import type { Company, Staff } from "@/lib/types";
import { Tx, useT } from "@/lib/i18n";

// 팀 관리 (PRD-auth A2): 초대 코드 보기·복사·새로 만들기, 직원 목록과 '퇴사 예정' 표시
export default function TeamPanel({
  teamName,
  staff,
  companies,
  onChanged,
}: {
  teamName: string;
  staff: Staff[];
  companies: Company[];
  onChanged: () => void;
}) {
  const t = useT();
  const code = useLoad(getInviteCode, "invite-code");
  const [shownCode, setShownCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const current = shownCode ?? code.data;
  const members = staff.filter((s) => s.role === "staff");

  async function copy() {
    if (!current) return;
    try {
      await navigator.clipboard.writeText(current);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* 복사가 막힌 브라우저에서는 코드를 보고 직접 적으면 됩니다 */
    }
  }

  async function regenerate() {
    if (!window.confirm(t("newCode_confirm"))) return;
    setBusy("code");
    setError(null);
    try {
      setShownCode(await regenerateInviteCode());
    } catch (e) {
      console.error(e);
      setError(t("newCode_err"));
    } finally {
      setBusy(null);
    }
  }

  async function toggleLeaving(s: Staff) {
    setBusy(s.id);
    setError(null);
    try {
      await setStaffStatus(s.id, s.status === "leaving" ? "active" : "leaving");
      onChanged();
    } catch (e) {
      console.error(e);
      setError(t("leaving_err"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="rounded-xl border border-navy-100 bg-white p-4">
      <h2 className="text-sm font-semibold text-navy-900">{t("team_title", { team: teamName })}</h2>

      <div className="mt-3 rounded-lg bg-navy-50 p-3">
        <p className="text-xs text-slate-600">{t("team_codeLabel")}</p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <span dir="ltr" className="font-mono text-2xl font-bold tracking-[0.3em] text-navy-900">
            {current ?? (code.error ? "------" : "······")}
          </span>
          <span className="flex gap-2">
            <button
              onClick={copy}
              disabled={!current}
              className="rounded-lg border border-navy-100 bg-white px-3 py-1.5 text-xs text-navy-700 hover:bg-navy-50 disabled:opacity-50"
            >
              {copied ? t("copied") : t("copy")}
            </button>
            <button
              onClick={regenerate}
              disabled={busy === "code"}
              className="rounded-lg border border-navy-100 bg-white px-3 py-1.5 text-xs text-navy-700 hover:bg-navy-50 disabled:opacity-50"
            >
              {busy === "code" ? t("makingCode") : t("newCode")}
            </button>
          </span>
        </div>
        {code.error && <p className="mt-1 text-xs text-rose-700">{t("code_loadErr")}</p>}
      </div>

      {members.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">
          <Tx k="team_noStaff" vars={{ code: <b className="font-mono">{current ?? "······"}</b> }} />
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-navy-50 text-sm">
          {members.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-2 py-2">
              <span>
                {s.name}
                <span className="ms-1 text-xs text-slate-400">· {t("companyCount", { n: companies.filter((c) => c.ownerId === s.id).length })}</span>
                {s.status === "leaving" && <span className="ms-1 text-xs text-rose-600">{t("leaving")}</span>}
              </span>
              <button
                onClick={() => toggleLeaving(s)}
                disabled={busy === s.id}
                className="shrink-0 rounded-lg border border-navy-100 px-2.5 py-1 text-xs text-navy-700 hover:bg-navy-50 disabled:opacity-50"
              >
                {s.status === "leaving" ? t("leaving_off") : t("leaving_on")}
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="mt-2 text-sm text-rose-700">{error}</p>}
    </section>
  );
}
