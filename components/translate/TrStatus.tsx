import type { TrValues } from "@/lib/content-lang";

export type TrState = "ok" | "manque" | "a_revoir" | null;

/** État de la traduction d'une ligne dans une langue (champs français non vides seulement). */
export function trStatus(tr: TrValues, lang: "en" | "nl", fr: Record<string, string>): TrState {
  const fields = Object.entries(fr).filter(([, v]) => v.trim());
  if (fields.length === 0) return null;
  if (fields.some(([f]) => !tr[lang]?.[f]?.trim())) return "manque";
  if (fields.some(([f, v]) => tr.src?.[f] !== undefined && tr.src[f] !== v)) return "a_revoir";
  return "ok";
}

export function TrStatus({ status }: { status: TrState }) {
  if (!status || status === "ok") return null;
  return status === "manque" ? (
    <span className="shrink-0 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">à traduire</span>
  ) : (
    <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800" title="Le français a changé depuis la traduction">
      à revoir
    </span>
  );
}
