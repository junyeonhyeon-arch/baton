"use client";

import { useEffect, useState } from "react";
import { addCompany } from "@/lib/data";
import { STAGES, type Stage, type Staff } from "@/lib/types";
import { useT } from "@/lib/i18n";

const field =
  "mt-1 w-full rounded-lg border border-navy-100 bg-white px-3 py-2 text-base focus:border-navy-600 focus:outline-none sm:text-sm";

// 고객사 추가 팝업 (PRD-auth A3, 관리자만)
export default function AddCompanyDialog({
  staff,
  onClose,
  onDone,
}: {
  staff: Staff[];
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const t = useT();
  const owners = staff.filter((s) => s.status === "active");
  const [name, setName] = useState("");
  const [product, setProduct] = useState("");
  const [stage, setStage] = useState<Stage>("상담");
  const [ownerId, setOwnerId] = useState(owners.find((s) => s.role === "staff")?.id ?? owners[0]?.id ?? "");
  const [nextAction, setNextAction] = useState("");
  const [caution, setCaution] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError(t("add_vName"));
    if (!ownerId) return setError(t("add_vOwner"));
    setSaving(true);
    setError(null);
    try {
      await addCompany({ name, product, stage, ownerId, nextAction, caution });
      const owner = owners.find((o) => o.id === ownerId)?.name ?? "";
      onDone(t("add_done", { name: name.trim(), owner }));
    } catch (err) {
      console.error(err);
      setError(t("add_err"));
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <form
        role="dialog"
        aria-label={t("add_title")}
        onSubmit={submit}
        className="max-h-[90vh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-2xl bg-white p-5 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-bold text-navy-900">{t("add_title")}</h2>
        <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800">{t("noRealData")}</p>
        <label className="block text-sm">
          <span className="text-slate-600">{t("add_name")}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("add_namePh")} className={field} />
        </label>
        <label className="block text-sm">
          <span className="text-slate-600">{t("add_product")}</span>
          <input value={product} onChange={(e) => setProduct(e.target.value)} placeholder={t("add_productPh")} className={field} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-sm">
            <span className="text-slate-600">{t("add_stage")}</span>
            <select value={stage} onChange={(e) => setStage(e.target.value as Stage)} className={field}>
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {t.stage(s)}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="text-slate-600">{t("add_owner")}</span>
            <select value={ownerId} onChange={(e) => setOwnerId(e.target.value)} className={field}>
              {owners.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                  {o.role === "manager" ? ` (${t("role_manager")})` : ""}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="block text-sm">
          <span className="text-slate-600">{t("add_next")}</span>
          <input value={nextAction} onChange={(e) => setNextAction(e.target.value)} className={field} />
        </label>
        <label className="block text-sm">
          <span className="text-slate-600">{t("add_caution")}</span>
          <input value={caution} onChange={(e) => setCaution(e.target.value)} className={field} />
        </label>
        {error && <p className="text-sm text-rose-700">{error}</p>}
        <div className="flex gap-2 pt-1">
          <button type="button" onClick={onClose} className="flex-1 rounded-lg border border-navy-100 py-2.5 text-sm text-slate-600">
            {t("cancel")}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 rounded-lg bg-navy-700 py-2.5 text-sm font-semibold text-white hover:bg-navy-900 disabled:opacity-50"
          >
            {saving ? t("add_busy") : t("add_btn")}
          </button>
        </div>
      </form>
    </div>
  );
}
