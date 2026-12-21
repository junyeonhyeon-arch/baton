"use client";

import { useEffect, useState } from "react";
import { transferCompanies } from "@/lib/data";
import type { Company, Staff } from "@/lib/types";
import { SignalDot, StageBadge } from "./ui";
import { Tx, useT } from "@/lib/i18n";

// 담당자 변경 + 재배정 팝업 (PRD F5)
// 처음에는 모든 고객사가 체크되어 있어 '담당자 변경'(전부 넘기기)이 되고,
// 일부만 체크하면 '재배정'(나눠 넘기기)이 됩니다.
export default function TransferDialog({
  from,
  companies,
  staff,
  onClose,
  onDone,
}: {
  from: Staff;
  companies: Company[];
  staff: Staff[];
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const t = useT();
  const receivers = staff.filter((s) => s.role === "staff" && s.id !== from.id && s.status === "active");
  const [checked, setChecked] = useState<number[]>(companies.map((c) => c.id));
  const [toId, setToId] = useState<string | null>(receivers[0]?.id ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Esc 키로 닫기
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const toggle = (id: number) => setChecked((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));
  const toName = receivers.find((r) => r.id === toId)?.name;

  async function submit() {
    if (checked.length === 0) return setError(t("tr_pickOne"));
    if (toId === null) return setError(t("tr_pickTo"));
    if (toId === from.id) return setError(t("tr_same"));
    setSaving(true);
    setError(null);
    try {
      const n = await transferCompanies(checked, from.id, toId);
      onDone(t("tr_done", { from: from.name, to: toName ?? "", n }));
    } catch (e) {
      console.error(e);
      const msg = (e as { message?: string })?.message;
      setError(
        msg === "manager_only" ? t("err_managerOnly") : t("tr_err"),
      );
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-label={t("tr_title")}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-bold text-navy-900">{t("tr_title")}</h2>
        <p className="mt-1 text-sm text-slate-500">
          <Tx k="tr_intro" vars={{ name: <b className="text-slate-700">{from.name}</b> }} />
        </p>

        {companies.length === 0 ? (
          <p className="mt-4 rounded-lg bg-navy-50 p-4 text-center text-sm text-slate-500">{t("tr_none")}</p>
        ) : (
          <ul className="mt-4 divide-y divide-navy-50 rounded-lg border border-navy-100">
            {companies.map((c) => (
              <li key={c.id}>
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5">
                  <input
                    type="checkbox"
                    checked={checked.includes(c.id)}
                    onChange={() => toggle(c.id)}
                    className="h-5 w-5 accent-navy-700"
                  />
                  <SignalDot daysAgo={c.daysAgo} />
                  <span className="flex-1 text-sm font-medium">{c.name}</span>
                  <StageBadge stage={c.stage} />
                </label>
              </li>
            ))}
          </ul>
        )}

        {receivers.length === 0 && (
          <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            {t("tr_noReceiver")}
          </p>
        )}
        <label className="mt-4 flex items-center gap-2 text-sm">
          <span className="shrink-0 text-slate-500">{t("tr_to")}</span>
          <select
            value={toId ?? ""}
            onChange={(e) => setToId(e.target.value)}
            className="flex-1 rounded-lg border border-navy-100 bg-white px-2 py-2 text-base sm:text-sm"
          >
            {receivers.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>

        {checked.length > 0 && toName && (
          <p className="mt-3 rounded-lg bg-navy-50 p-3 text-sm text-navy-700">
            <Tx k="tr_preview" vars={{ n: checked.length, name: <b>{toName}</b> }} />
          </p>
        )}
        {error && <p className="mt-3 text-sm text-rose-700">{error}</p>}

        <div className="mt-4 flex gap-2">
          <button onClick={onClose} className="flex-1 rounded-lg border border-navy-100 py-2.5 text-sm text-slate-600">
            {t("cancel")}
          </button>
          <button
            onClick={submit}
            disabled={saving || companies.length === 0}
            className="flex-1 rounded-lg bg-navy-700 py-2.5 text-sm font-semibold text-white hover:bg-navy-900 disabled:opacity-50"
          >
            {saving ? t("tr_busy") : t("tr_btn")}
          </button>
        </div>
      </div>
    </div>
  );
}
