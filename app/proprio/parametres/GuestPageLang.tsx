"use client";

// Section « Page client » des Paramètres : sélecteur FR / EN / NL et bouton « Traduire ».
// FR = le formulaire habituel ; EN / NL = traduction des textes libres (urgence, code d'accès, caution).

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { LangToggle, TranslateButton } from "@/components/translate/LangBar";
import { TrStatus, trStatus } from "@/components/translate/TrStatus";
import { langName, type EditLang, type TrValues } from "@/lib/content-lang";
import { saveTranslation, translateTexts } from "@/lib/translation-actions";

type Fields = Record<string, string>;
export type LangLabel = { key: string; label: string; rows: number };
const LABELS: LangLabel[] = [
  { key: "emergencyInfo", label: "En cas d'urgence", rows: 3 },
  { key: "accessCode", label: "Code d'accès et explication", rows: 2 },
  { key: "depositAmount", label: "Montant de la caution", rows: 1 },
  { key: "depositTerms", label: "Conditions de retenue", rows: 3 },
];

export function GuestPageLang({
  propertyId,
  fr,
  tr,
  deepl,
  children,
  labels = LABELS,
  intro,
  emptyNote,
  translateAll = true,
}: {
  propertyId: number;
  fr: Fields;
  tr: TrValues;
  deepl: boolean;
  children: ReactNode;
  /** Champs traduisibles de ce bloc (par défaut : ceux de la page client). */
  labels?: LangLabel[];
  intro?: string;
  emptyNote?: string;
  /** Bouton « Traduire » qui traduit tous les textes du logement d'un coup. */
  translateAll?: boolean;
}) {
  const [lang, setLang] = useState<EditLang>("fr");
  const status = (["en", "nl"] as const).map((l) => trStatus(tr, l, pickFields(fr, labels))).find((s) => s && s !== "ok") ?? null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-stone-50 px-3 py-2">
        <span className="text-sm text-stone-600">Langue des textes</span>
        <LangToggle value={lang} onChange={setLang} />
        <TrStatus status={status} />
        {translateAll && <TranslateButton targets={[{ kind: "property", id: propertyId }]} deepl={deepl} className="ml-auto" />}
      </div>
      <div hidden={lang !== "fr"}>{children}</div>
      {lang !== "fr" && (
        <Editor key={lang} propertyId={propertyId} lang={lang} fr={fr} tr={tr} deepl={deepl} labels={labels} intro={intro} emptyNote={emptyNote} />
      )}
    </div>
  );
}

function Editor({
  propertyId,
  lang,
  fr,
  tr,
  deepl,
  labels,
  intro,
  emptyNote,
}: {
  propertyId: number;
  lang: "en" | "nl";
  fr: Fields;
  tr: TrValues;
  deepl: boolean;
  labels: LangLabel[];
  intro?: string;
  emptyNote?: string;
}) {
  const router = useRouter();
  const initial = Object.fromEntries(labels.map(({ key }) => [key, tr[lang]?.[key] ?? ""])) as Fields;
  const [values, setValues] = useState<Fields>(initial);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const shown = labels.filter(({ key }) => fr[key].trim());
  const dirty = labels.some(({ key }) => values[key] !== initial[key]);

  if (shown.length === 0) {
    return <p className="text-sm text-stone-500">{emptyNote ?? "Aucun texte libre à traduire : remplissez d'abord les champs en français."}</p>;
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-600">
        {intro ?? (
          <>
            Textes en {langName(lang)} montrés aux clients qui lisent leur page dans cette langue. Vide : le français est affiché.
            Les horaires, le contact et le logo sont communs à toutes les langues.
          </>
        )}
      </p>
      {shown.map(({ key, label, rows }) => {
        const src = tr.src?.[key];
        const outdated = values[key] && src !== undefined && src !== fr[key];
        return (
          <div key={key} className="grid gap-2 md:grid-cols-2">
            <div>
              <span className="label">{label} (français)</span>
              <p className="whitespace-pre-line rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-700">{fr[key]}</p>
            </div>
            <div>
              <span className="label">
                {label} ({langName(lang)})
                {outdated && <span className="ml-2 text-[11px] font-medium text-amber-700">le français a changé</span>}
              </span>
              {rows === 1 ? (
                <input value={values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} className="input" placeholder={fr[key]} aria-label={`${label} en ${langName(lang)}`} />
              ) : (
                <textarea value={values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} rows={rows} className="input" placeholder={fr[key]} aria-label={`${label} en ${langName(lang)}`} />
              )}
            </div>
          </div>
        );
      })}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {msg && <span className="mr-auto text-sm text-stone-600">{msg}</span>}
        {deepl && (
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await translateTexts(shown.map(({ key }) => fr[key]), lang);
                if (!res.ok) return setMsg(res.error);
                const next = { ...values };
                shown.forEach(({ key }, i) => (next[key] = res.texts[i] ?? ""));
                setValues(next);
                setMsg("Traduction proposée : relisez puis enregistrez.");
              })
            }
            className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-sm disabled:opacity-50"
          >
            <Languages className="h-4 w-4" /> Traduire en {langName(lang)}
          </button>
        )}
        <button
          type="button"
          disabled={!dirty || pending}
          onClick={() =>
            start(async () => {
              const res = await saveTranslation("property", propertyId, lang, values);
              setMsg(res.ok ? "Enregistré ✓" : res.error);
              if (res.ok) router.refresh();
            })
          }
          className="btn-primary px-4 py-1.5"
        >
          Enregistrer
        </button>
      </div>
    </div>
  );
}

const pickFields = (fr: Fields, labels: LangLabel[]) => Object.fromEntries(labels.map(({ key }) => [key, fr[key] ?? ""]));
