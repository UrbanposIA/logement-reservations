"use client";

import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";

function Arrow({ dir }: { dir: "prev" | "next" }) {
  const { pending } = useLinkStatus();
  return (
    <span className="relative inline-flex h-5 w-5 items-center justify-center">
      <span className={pending ? "opacity-0" : ""}>{dir === "prev" ? "←" : "→"}</span>
      <span
        aria-hidden
        className={`absolute inset-0 animate-spin rounded-full border-2 border-stone-300 border-t-teal-700 ${pending ? "" : "hidden"}`}
      />
    </span>
  );
}

/** Flèches mois précédent / suivant, préchargées pour un changement immédiat, avec indicateur de chargement. */
export function MonthArrow({ href, dir }: { href: string; dir: "prev" | "next" }) {
  return (
    <Link href={href} prefetch scroll={false} className="btn-secondary px-3" aria-label={dir === "prev" ? "Mois précédent" : "Mois suivant"}>
      <Arrow dir={dir} />
    </Link>
  );
}

/** Sur téléphone, glisser le calendrier vers la gauche ou la droite change de mois. */
export function SwipeMonths({ prevHref, nextHref, children }: { prevHref: string; nextHref: string; children: React.ReactNode }) {
  const router = useRouter();
  const start = useRef<{ x: number; y: number } | null>(null);
  return (
    <div
      onTouchStart={(e) => { const t = e.touches[0]; start.current = { x: t.clientX, y: t.clientY }; }}
      onTouchEnd={(e) => {
        const s = start.current; start.current = null;
        if (!s) return;
        const t = e.changedTouches[0];
        const dx = t.clientX - s.x, dy = t.clientY - s.y;
        if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) router.push(dx < 0 ? nextHref : prevHref, { scroll: false });
      }}
    >
      {children}
    </div>
  );
}
