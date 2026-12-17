"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { translateAndSave, translateProperty } from "@/lib/translation-actions";
import { EDIT_LANGS, type EditLang, type TrKind } from "@/lib/content-lang";

/** Sélecteur FR / EN / NL d'un bloc (section, famille…). */
export function LangToggle({ value, onChange, className = "" }: { value: EditLang; onChange: (l: EditLang) => void; className?: string }) {
  return (
    <div className={`inline-flex shrink-0 rounded-lg bg-stone-100 p-0.5 text-[11px] ${className}`} role="radiogroup" aria-label="Langue du bloc">
      {EDIT_LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          role="radio"
          aria-checked={value === l.code}
          title={`Voir et modifier en ${l.name}`}
          onClick={(e) => {
            e.stopPropagation();
            onChange(l.code);
          }}
          className={`rounded-md px-1.5 py-0.5 font-semibold transition ${value === l.code ? "bg-teal-700 text-white shadow-sm" : "text-stone-500 hover:bg-white"}`}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}

/** En-tête des pages de contenu : « Tout traduire » (ce qui manque, en anglais et néerlandais). */
export function TranslateAll({ propertyId, deepl }: { propertyId: number; deepl: boolean }) {
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <span className="inline-flex items-center gap-2">
      <TranslateAllButton propertyId={propertyId} deepl={deepl} onMsg={setMsg} pending={false} />
      {msg && <span className="text-sm text-stone-600">{msg}</span>}
    </span>
  );
}

function TranslateAllButton({ propertyId, deepl, onMsg, pending: busy }: { propertyId: number; deepl: boolean; onMsg: (m: string) => void; pending: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (!deepl) {
    return (
      <a href="/proprio/parametres#traduction" className="text-sm text-stone-500 hover:text-teal-700" title="Ajoutez la clé DeepL dans Paramètres">
        <Languages className="mr-1 inline h-4 w-4" />Traduire : ajouter la clé DeepL
      </a>
    );
  }
  return (
    <button
      type="button"
      disabled={pending || busy}
      onClick={() =>
        start(async () => {
          const res = await translateProperty(propertyId);
          onMsg(res.ok ? (res.count ? `${res.count} texte${res.count > 1 ? "s" : ""} traduit${res.count > 1 ? "s" : ""}.` : "Tout est déjà traduit.") : res.error);
          router.refresh();
        })
      }
      className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-sm disabled:opacity-50"
      title="Traduire en anglais et en néerlandais tout ce qui n'est pas encore traduit"
    >
      <Languages className="h-4 w-4" /> {pending ? "Traduction…" : "Tout traduire"}
    </button>
  );
}

/** Bouton « Traduire » d'un bloc : traduit en anglais et en néerlandais et enregistre (remplace l'existant). */
export function TranslateButton({
  targets,
  deepl,
  className = "",
}: {
  targets: { kind: TrKind; id: number }[];
  deepl: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  if (!deepl) return null;
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await translateAndSave(targets, ["en", "nl"]);
            setMsg(res.ok ? "Traduit en EN et NL ✓" : res.error);
            router.refresh();
          })
        }
        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-teal-700 ring-1 ring-teal-200 hover:bg-teal-50 disabled:opacity-50"
        title="Traduire en anglais et en néerlandais (remplace les traductions existantes)"
      >
        <Languages className="h-3.5 w-3.5" /> {pending ? "Traduction…" : "Traduire"}
      </button>
      {msg && <span className="text-xs text-stone-600">{msg}</span>}
    </span>
  );
}
