"use client";

import { useEffect, useState } from "react";
import { transferCompanies } from "@/lib/data";
import type { Company, Staff } from "@/lib/types";
import { SignalDot, StageBadge } from "./ui";

// 담당자 변경 + 재배정 팝업 (PRD F5)
// 처음에는 모든 고객사가 체크되어 있어 '담당자 변경'(전부 넘기기)이 되고,
// 일부만 체크하면 '재배정'(나눠 넘기기)이 됩니다.
export const OVERLOAD = 6; // 과부하 기준선 (PRD F5)

export default function TransferDialog({
  from,
  companies,
  staff,
  ownedCount,
  initialChecked,
  onClose,
  onDone,
}: {
  from: Staff;
  companies: Company[];
  staff: Staff[];
  ownedCount: (staffId: number) => number; // 받을 직원이 지금 맡은 고객사 수
  initialChecked?: number[]; // 위험 고객사 카드에서 열면 그 고객사만 체크
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const receivers = staff.filter((s) => s.role === "staff" && s.id !== from.id && s.status === "active");
  const [checked, setChecked] = useState<number[]>(initialChecked ?? companies.map((c) => c.id));
  const [toId, setToId] = useState<number | null>(receivers[0]?.id ?? null);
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
    if (checked.length === 0) return setError("넘길 고객사를 하나 이상 골라 주세요.");
    if (toId === null) return setError("받을 직원을 골라 주세요.");
    if (toId === from.id) return setError("같은 사람에게는 넘길 수 없어요.");
    setSaving(true);
    setError(null);
    try {
      const n = await transferCompanies(checked, from.id, toId);
      onDone(`${from.name} → ${toName}: 고객사 ${n}곳을 넘겼어요. 기록과 다음 할 일은 그대로예요.`);
    } catch (e) {
      console.error(e);
      setError("담당자를 바꾸지 못했어요. 아무것도 바뀌지 않았으니 다시 시도해 주세요.");
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-label="담당자 변경"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-bold text-navy-900">담당자 변경</h2>
        <p className="mt-1 text-sm text-slate-500">
          <b className="text-slate-700">{from.name}</b>의 고객사 중 넘길 곳을 고르세요. 일부만 고르면 나눠서 넘길 수 있어요.
        </p>

        {companies.length === 0 ? (
          <p className="mt-4 rounded-lg bg-navy-50 p-4 text-center text-sm text-slate-500">넘길 고객사가 없어요.</p>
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

        <fieldset className="mt-4">
          <legend className="text-sm text-slate-500">받을 직원</legend>
          <div className="mt-1.5 grid gap-2">
            {receivers.map((r) => {
              const now = ownedCount(r.id);
              const after = now + checked.length;
              const over = after > OVERLOAD;
              const selected = r.id === toId;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setToId(r.id)}
                  aria-pressed={selected}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-start text-sm ${
                    selected ? "border-navy-700 bg-navy-50 ring-1 ring-navy-700" : "border-navy-100 bg-white hover:border-navy-600"
                  }`}
                >
                  <span className="font-medium text-navy-900">{r.name}</span>
                  <span className={`whitespace-nowrap text-xs ${over ? "font-semibold text-rose-600" : "text-slate-500"}`}>
                    지금 {now}곳 → 넘기면 {after}곳
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>
        {toName && toId !== null && ownedCount(toId) + checked.length > OVERLOAD && (
          <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm font-medium text-rose-700">
            ⚠ {toName} 님이 {ownedCount(toId) + checked.length}곳을 맡게 되어 과부하 기준({OVERLOAD}곳)을 넘어요. 일부를 다른 직원에게 나눠
            주는 것을 권해요.
          </p>
        )}

        {checked.length > 0 && toName && (
          <p className="mt-3 rounded-lg bg-navy-50 p-3 text-sm text-navy-700">
            고객사 {checked.length}곳의 기록과 다음 할 일이 그대로 <b>{toName}</b>에게 넘어갑니다.
          </p>
        )}
        {error && <p className="mt-3 text-sm text-rose-700">{error}</p>}

        <div className="mt-4 flex gap-2">
          <button onClick={onClose} className="flex-1 rounded-lg border border-navy-100 py-2.5 text-sm text-slate-600">
            취소
          </button>
          <button
            onClick={submit}
            disabled={saving || companies.length === 0}
            className="flex-1 rounded-lg bg-navy-700 py-2.5 text-sm font-semibold text-white hover:bg-navy-900 disabled:opacity-50"
          >
            {saving ? "넘기는 중…" : "넘기기"}
          </button>
        </div>
      </div>
    </div>
  );
}
