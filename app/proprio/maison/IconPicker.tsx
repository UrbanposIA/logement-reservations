"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { HOUSE_ICONS, SectionIcon } from "@/lib/icons";

/** Bouton qui ouvre la bibliothèque d'icônes. value : "i:nom", emoji (ancien) ou null. */
export default function IconPicker({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const groups = useMemo(() => {
    const n = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const needle = n(q.trim());
    const m = new Map<string, [string, (typeof HOUSE_ICONS)[string]][]>();
    for (const [k, e] of Object.entries(HOUSE_ICONS)) {
      if (needle && !n(e.label).includes(needle) && !k.includes(needle)) continue;
      if (!m.has(e.group)) m.set(e.group, []);
      m.get(e.group)!.push([k, e]);
    }
    return [...m.entries()];
  }, [q]);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Choisir une icône"
        aria-expanded={open}
        className="flex h-10 w-10 items-center justify-center rounded-lg border border-stone-300 bg-white text-lg text-teal-700 shadow-sm hover:border-teal-500"
      >
        {value ? <SectionIcon icon={value} /> : <span className="text-xs text-stone-400">Icône</span>}
      </button>
      {open && (
        <div className="absolute left-0 top-12 z-30 w-[min(22rem,calc(100vw-3rem))] rounded-xl border border-stone-200 bg-white p-3 shadow-xl">
          <div className="mb-2 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-stone-400" />
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher (piscine, wifi…)" className="input pl-8" />
            </div>
            {value && (
              <button type="button" onClick={() => { onChange(null); setOpen(false); }} className="flex items-center gap-1 rounded-lg px-2 py-2 text-xs text-stone-500 hover:bg-stone-100">
                <X className="h-3.5 w-3.5" /> Aucune
              </button>
            )}
          </div>
          <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
            {groups.length === 0 && <p className="py-4 text-center text-sm text-stone-500">Aucune icône trouvée.</p>}
            {groups.map(([group, icons]) => (
              <div key={group}>
                <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-stone-400">{group}</div>
                <div className="grid grid-cols-7 gap-1">
                  {icons.map(([k, e]) => {
                    const selected = value === `i:${k}`;
                    return (
                      <button
                        key={k}
                        type="button"
                        title={e.label}
                        aria-label={e.label}
                        onClick={() => { onChange(`i:${k}`); setOpen(false); }}
                        className={`flex aspect-square items-center justify-center rounded-lg transition ${selected ? "bg-teal-700 text-white" : "text-stone-600 hover:bg-teal-50 hover:text-teal-700"}`}
                      >
                        <e.Icon className="h-5 w-5" strokeWidth={1.75} />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
