"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/proprio", label: "Calendrier", exact: true },
  { href: "/proprio/reservations", label: "Réservations" },
  { href: "/proprio/clients", label: "Clients" },
  { href: "/proprio/maison", label: "Infos maison" },
  { href: "/proprio/inventaire", label: "Inventaire" },
  { href: "/proprio/messages", label: "Messages" },
  { href: "/proprio/logements", label: "Logements" },
  { href: "/proprio/equipe", label: "Équipe" },
];

export default function NavLinks({ unread = 0 }: { unread?: number }) {
  const path = usePathname();
  return (
    <nav className="flex flex-wrap gap-1 text-sm">
      {LINKS.map((l) => {
        const active = l.exact ? path === l.href : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={`rounded-md px-3 py-1.5 ${active ? "bg-teal-50 font-medium text-teal-800" : "text-stone-600 hover:bg-stone-100"}`}
          >
            {l.label}
            {l.href === "/proprio/messages" && unread > 0 && (
              <span className="ml-1.5 rounded-full bg-red-600 px-1.5 text-[11px] font-semibold text-white">{unread}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
