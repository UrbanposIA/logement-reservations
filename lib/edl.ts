import { accessState, type AccessDays } from "@/lib/access";
import { exitOpensAt } from "@/lib/guest/exit-rules";
import { isFuture } from "@/lib/guest/format";

// Statut d'un état des lieux, pour la liste et la fiche : à faire, en cours, terminé.

export type Tone = "ok" | "wip" | "todo" | "off" | "review";
export type Badge = { label: string; tone: Tone };

export const TONE: Record<Tone, string> = {
  ok: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  wip: "bg-amber-50 text-amber-800 ring-amber-200",
  todo: "bg-sky-50 text-sky-800 ring-sky-200",
  review: "bg-violet-50 text-violet-800 ring-violet-200",
  off: "bg-stone-100 text-stone-500 ring-stone-200",
};

type R = { checkIn: Date; checkOut: Date; status: string; property?: AccessDays | null };

export function entryBadge(r: R, submitted: boolean, checked: number, total: number): Badge {
  if (submitted) return { label: "Terminé · signé", tone: "ok" };
  if (checked) return { label: `En cours ${checked}/${total}`, tone: "wip" };
  const s = accessState(r);
  if (s === "pas_encore") return { label: "Pas encore ouvert", tone: "off" };
  if (s === "expire" || s === "annule") return { label: "Non fait", tone: "off" };
  return { label: "À faire (client)", tone: "todo" };
}

export function exitBadge(r: R, sub: { closedAt: Date | null } | null, checked: number, total: number): Badge {
  if (sub?.closedAt) return { label: "Terminé · clôturé", tone: "ok" };
  if (sub) return { label: "À clôturer", tone: "review" };
  if (checked) return { label: `En cours ${checked}/${total}`, tone: "wip" };
  if (isFuture(exitOpensAt(r))) return { label: "Après le départ", tone: "off" };
  return { label: "À faire (ménage)", tone: "todo" };
}
