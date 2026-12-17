"use client";

import { useEffect, useState } from "react";
import { House, ClipboardCheck, Info, MessageSquare } from "lucide-react";

const TABS = ["infos", "etat-des-lieux", "contact"] as const;
export type GuestTab = (typeof TABS)[number];
const ICONS: Record<GuestTab, typeof Info> = { infos: Info, "etat-des-lieux": ClipboardCheck, contact: MessageSquare };
const isTab = (v: string): v is GuestTab => (TABS as readonly string[]).includes(v);

/**
 * Page client en trois onglets (Informations pratiques, État des lieux, Contact), avec une barre du haut
 * dans le style de l'espace propriétaire. L'onglet choisi est gardé dans l'adresse (#infos, #etat-des-lieux, #contact).
 * Les trois contenus restent montés (masqués) pour ne rien perdre de ce qui est en cours de saisie.
 */
export function GuestTabs({
  name,
  subtitle,
  logo,
  labels,
  done,
  panels,
}: {
  name: string;
  subtitle: string;
  logo: string | null;
  labels: Record<GuestTab, string>;
  /** Coche verte sur l'onglet (état des lieux validé). */
  done?: Partial<Record<GuestTab, boolean>>;
  panels: Record<GuestTab, React.ReactNode>;
}) {
  const [tab, setTab] = useState<GuestTab>("infos");

  useEffect(() => {
    const fromHash = () => {
      // Onglet de l'adresse, sinon le dernier ouvert (garde l'onglet quand on change de langue).
      const h = window.location.hash.slice(1) || sessionStorage.getItem("onglet-client") || "";
      if (isTab(h)) setTab(h);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  const open = (t: GuestTab) => {
    setTab(t);
    sessionStorage.setItem("onglet-client", t);
    history.replaceState(null, "", `${window.location.pathname}${window.location.search}#${t}`);
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      <header className="sticky top-0 z-30 mx-[calc(50%-50vw)] border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-2xl space-y-2.5 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandMark logo={logo} />
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-semibold text-stone-900">{name}</span>
              <span className="block truncate text-xs text-stone-500">{subtitle}</span>
            </span>
          </div>
          <nav className="grid grid-cols-3 gap-1 rounded-2xl bg-stone-100 p-1 text-sm" role="tablist">
            {TABS.map((t) => {
              const Icon = ICONS[t];
              const on = tab === t;
              return (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls={`onglet-${t}`}
                  onClick={() => open(t)}
                  className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-2 text-[13px] leading-tight transition sm:flex-row sm:gap-1.5 sm:text-sm ${
                    on ? "bg-teal-700 font-medium text-white shadow-sm" : "text-stone-700 hover:bg-white"
                  }`}
                >
                  <Icon className={`h-[18px] w-[18px] shrink-0 ${on ? "text-white" : "text-stone-500"}`} strokeWidth={1.9} />
                  <span className="text-center">
                    {labels[t]}
                    {done?.[t] && <span className={on ? "text-white" : "text-teal-700"}> ✓</span>}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>
      {TABS.map((t) => (
        <div key={t} id={`onglet-${t}`} role="tabpanel" hidden={tab !== t} className="pb-16 pt-6">
          {panels[t]}
        </div>
      ))}
    </>
  );
}

/** Logo du logement, ou la maison sur fond sarcelle de l'espace propriétaire. */
export function BrandMark({ logo, size = "md" }: { logo: string | null; size?: "md" | "lg" }) {
  const box = size === "lg" ? "h-14 w-14 rounded-2xl" : "h-9 w-9 rounded-xl";
  if (logo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logo} alt="" className={`${box} shrink-0 border border-stone-200 bg-white object-contain`} />;
  }
  return (
    <span className={`${box} flex shrink-0 items-center justify-center bg-gradient-to-br from-teal-600 to-teal-800 text-white shadow-sm`}>
      <House className={size === "lg" ? "h-7 w-7" : "h-5 w-5"} strokeWidth={2} />
    </span>
  );
}
