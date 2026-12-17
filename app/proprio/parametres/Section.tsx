"use client";

import { useEffect } from "react";

/**
 * Section repliable de la page Paramètres (accordéon).
 * Fermée par défaut, sauf `open` (ex. la section qu'on vient d'enregistrer).
 * S'ouvre aussi quand l'adresse vise son id ou un élément à l'intérieur (#telephone…).
 */
export function Section({
  id,
  title,
  summary,
  open = false,
  children,
}: {
  id: string;
  title: string;
  summary?: string;
  open?: boolean;
  children: React.ReactNode;
}) {
  useEffect(() => {
    function openFromHash() {
      const target = window.location.hash.slice(1);
      if (!target) return;
      const el = document.getElementById(target);
      const section = document.getElementById(id);
      if (!el || !section || !section.contains(el)) return;
      // Ouvre la section et les blocs repliés intermédiaires (ex. un modèle d'e-mail #email-avis).
      for (let d = el.closest("details"); d && section.contains(d); d = d.parentElement?.closest("details") ?? null) d.open = true;
      el.scrollIntoView({ block: "start" });
    }
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, [id]);

  return (
    <details id={id} open={open} className="group scroll-mt-4 rounded-xl border border-stone-200 bg-white shadow-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block font-semibold">{title}</span>
          {summary && <span className="block text-sm text-stone-500">{summary}</span>}
        </span>
        <span aria-hidden className="text-xl text-stone-400 transition group-open:rotate-180">⌄</span>
      </summary>
      <div className="space-y-4 border-t border-stone-100 px-5 py-4">{children}</div>
    </details>
  );
}
