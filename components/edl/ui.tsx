import Link from "next/link";
import { TONE, type Badge } from "@/lib/edl";
import { STATUS_LABELS } from "@/lib/guest/format";

export function StatusBadge({ b }: { b: Badge }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${TONE[b.tone]}`}>
      {b.label}
    </span>
  );
}

const CHECK_STYLE: Record<string, string> = {
  ok: "bg-emerald-50 text-emerald-800",
  manquant: "bg-amber-500 text-white",
  abime: "bg-rose-600 text-white",
  autre: "bg-rose-600 text-white",
};

export function CheckPill({ status }: { status: string }) {
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${CHECK_STYLE[status] ?? "bg-stone-100"}`}>
      {status === "autre" ? "Problème" : (STATUS_LABELS[status] ?? status)}
    </span>
  );
}

export function Thumbs({ photos, size = "h-16 w-16" }: { photos: { id: number; url: string }[]; size?: string }) {
  if (photos.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {photos.map((p) => (
        <a key={p.id} href={p.url} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.url} alt="Photo d'état des lieux" loading="lazy" className={`${size} rounded-lg border border-stone-200 object-cover`} />
        </a>
      ))}
    </div>
  );
}

/** Onglets du menu États des lieux. */
export function EdlTabs({ active, openAnomalies, query = "" }: { active: string; openAnomalies: number; query?: string }) {
  const tabs = [
    { key: "suivi", href: "/proprio/etats-des-lieux", label: "En cours et à venir" },
    { key: "passes", href: "/proprio/etats-des-lieux?vue=passes", label: "Plus anciens" },
    { key: "anomalies", href: "/proprio/etats-des-lieux/anomalies", label: "Anomalies", badge: openAnomalies },
    { key: "historique", href: "/proprio/etats-des-lieux/historique", label: "Historique" },
  ];
  return (
    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 text-sm">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href + (query && !t.href.includes("?") ? `?${query}` : query ? `&${query}` : "")}
          className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 ${
            active === t.key ? "bg-stone-800 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50"
          }`}
        >
          {t.label}
          {!!t.badge && (
            <span className="min-w-5 rounded-full bg-red-600 px-1.5 text-center text-[11px] font-semibold leading-5 text-white">
              {t.badge}
            </span>
          )}
        </Link>
      ))}
    </div>
  );
}
