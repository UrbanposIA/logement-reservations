"use client";

import { useRef, useState, useTransition } from "react";
import { Languages } from "lucide-react";
import { autoTranslate } from "./actions";

type Field = HTMLInputElement | HTMLTextAreaElement;

/**
 * Bouton « Traduire » : remplit les champs EN/NL du formulaire avec DeepL, sans enregistrer.
 * - all : tous les champs vides de la page ;
 * - row : les deux champs d'une ligne (remplace ce qui y est déjà).
 */
export function AutoTranslate({ row, label, className = "" }: { row?: string; label: string; className?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  const run = () =>
    start(async () => {
      setMsg(null);
      const form = ref.current?.form;
      if (!form) return;
      const fields = [...form.querySelectorAll<Field>("[data-fr]")].filter((f) =>
        row ? f.dataset.row === row : !f.value.trim(),
      );
      if (fields.length === 0) return setMsg("Rien à traduire.");
      let done = 0;
      for (const lang of ["en", "nl"] as const) {
        const list = fields.filter((f) => f.dataset.lang === lang);
        if (list.length === 0) continue;
        const res = await autoTranslate(list.map((f) => f.dataset.fr ?? ""), lang);
        if (!res.ok) return setMsg(res.error);
        list.forEach((f, i) => {
          f.value = res.texts[i] ?? f.value;
          f.classList.add("ring-2", "ring-amber-300");
        });
        done += list.length;
      }
      setMsg(row ? "Traduit, pensez à enregistrer." : `${done} champ${done > 1 ? "s" : ""} traduit${done > 1 ? "s" : ""}, vérifiez puis enregistrez.`);
    });

  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <button ref={ref} type="button" onClick={run} disabled={pending} className={row ? "rounded-md px-2 py-0.5 text-xs text-teal-700 ring-1 ring-teal-200 hover:bg-teal-50 disabled:opacity-50" : "btn-secondary inline-flex items-center gap-2 disabled:opacity-50"}>
        <Languages className={row ? "hidden" : "h-4 w-4"} />
        {pending ? "Traduction…" : label}
      </button>
      {msg && <span className="text-xs text-stone-600">{msg}</span>}
    </span>
  );
}
