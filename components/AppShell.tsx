"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { House, LogOut, Menu, X } from "lucide-react";
import { NAV_ICONS } from "@/lib/icons";
import { InstallHelp } from "@/components/pwa/InstallHelp";
import { APP_INSTALL_TEXT } from "@/lib/pwa/install-text";

export type NavLink = {
  href: string;
  label: string;
  icon: keyof typeof NAV_ICONS;
  exact?: boolean;
  /** Autres débuts d'adresse qui rendent ce lien actif. */
  also?: string[];
  badge?: number;
};

/**
 * Cadre de l'application connectée.
 * - Grand écran : barre latérale fixe avec le menu, le compte et « Se déconnecter ».
 * - Téléphone : barre en haut toujours visible, bouton menu en haut à gauche qui ouvre un tiroir.
 */
export default function AppShell({
  title,
  subtitle,
  links,
  user,
  logout,
  children,
}: {
  title: string;
  subtitle?: string;
  links: NavLink[];
  user: { name: string; email: string; roleLabel: string };
  logout: () => Promise<void>;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(path);
  if (lastPath !== path) {
    // Ferme le tiroir à chaque changement de page.
    setLastPath(path);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open]);

  const isActive = (l: NavLink) =>
    (l.exact ? path === l.href : path.startsWith(l.href)) || (l.also ?? []).some((p) => path.startsWith(p));
  const current = links.find(isActive);
  const badgeTotal = links.reduce((n, l) => n + (l.badge ?? 0), 0);

  const nav = (
    <nav className="flex flex-col gap-0.5" aria-label="Menu principal">
      {links.map((l) => {
        const Icon = NAV_ICONS[l.icon];
        const active = isActive(l);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition lg:py-2 lg:text-sm ${
              active ? "bg-teal-700 font-medium text-white shadow-sm" : "text-stone-700 hover:bg-stone-100"
            }`}
          >
            <Icon className={`h-5 w-5 shrink-0 lg:h-[18px] lg:w-[18px] ${active ? "text-white" : "text-stone-400 group-hover:text-teal-700"}`} strokeWidth={1.9} />
            <span className="flex-1">{l.label}</span>
            {!!l.badge && (
              <span className={`min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold leading-5 ${active ? "bg-white text-teal-800" : "bg-red-600 text-white"}`}>
                {l.badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const account = (
    <div className="space-y-3 border-t border-stone-200 pt-4">
      <div className="flex items-center gap-3 px-1">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-100 text-sm font-semibold uppercase text-teal-800">
          {(user.name || user.email).slice(0, 1)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{user.name || user.email}</div>
          <div className="truncate text-xs text-stone-500">{user.roleLabel}</div>
        </div>
        {/* Installer l'app sur l'écran d'accueil (cachée une fois installée). */}
        <InstallHelp t={APP_INSTALL_TEXT} variant="icon" />
      </div>
      <form action={logout}>
        <button className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 shadow-sm transition hover:border-red-200 hover:bg-red-50 hover:text-red-700">
          <LogOut className="h-4 w-4" strokeWidth={2} />
          Se déconnecter
        </button>
      </form>
    </div>
  );

  const brand = (
    <Link href={links[0]?.href ?? "/"} className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-teal-800 text-white shadow-sm">
        <House className="h-5 w-5" strokeWidth={2} />
      </span>
      <span className="leading-tight">
        <span className="block font-semibold text-stone-900">{title}</span>
        {subtitle && <span className="block text-xs text-stone-500">{subtitle}</span>}
      </span>
    </Link>
  );

  return (
    <div className="min-h-screen lg:pl-60">
      {/* Grand écran : barre latérale */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-stone-200 bg-white px-3 py-5 lg:flex">
        <div className="mb-6 px-2">{brand}</div>
        <div className="flex-1 overflow-y-auto">{nav}</div>
        {account}
      </aside>

      {/* Téléphone : barre du haut toujours visible */}
      <header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center gap-2 border-b border-stone-200 bg-white/95 px-2 backdrop-blur lg:hidden">
        <button
          onClick={() => setOpen(true)}
          aria-label="Ouvrir le menu"
          aria-expanded={open}
          className="relative flex h-10 w-10 items-center justify-center rounded-xl text-stone-700 active:bg-stone-100"
        >
          <Menu className="h-6 w-6" strokeWidth={2} />
          {badgeTotal > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-red-600 ring-2 ring-white" />}
        </button>
        <div className="min-w-0 flex-1 truncate text-base font-semibold">{current?.label ?? title}</div>
      </header>

      {/* Téléphone : tiroir du menu */}
      <div className={`fixed inset-0 z-40 lg:hidden ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
        <div
          onClick={() => setOpen(false)}
          className={`absolute inset-0 bg-stone-900/40 transition-opacity duration-200 ${open ? "opacity-100" : "opacity-0"}`}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className={`absolute inset-y-0 left-0 flex w-[82%] max-w-xs flex-col bg-white px-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl transition-transform duration-200 ease-out ${
            open ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="mb-4 flex items-center justify-between px-2">
            {brand}
            <button onClick={() => setOpen(false)} aria-label="Fermer le menu" className="flex h-10 w-10 items-center justify-center rounded-xl text-stone-500 active:bg-stone-100">
              <X className="h-6 w-6" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">{nav}</div>
          {account}
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-4 pb-10 pt-20 lg:px-8 lg:pt-8">{children}</main>
    </div>
  );
}
