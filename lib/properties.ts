import "server-only";
import { prisma } from "@/lib/db";

/** Tous les logements, par ordre de création. */
export function listProperties() {
  return prisma.property.findMany({ orderBy: { id: "asc" } });
}

/**
 * Logement choisi via ?logement=<id> ; par défaut le premier.
 * Renvoie null s'il n'existe aucun logement.
 */
export async function resolveProperty(param?: string | null) {
  const all = await listProperties();
  const id = Number(param);
  return { all, current: all.find((p) => p.id === id) ?? all[0] ?? null };
}

/**
 * Filtre de liste par logement (?logement=<id>) : current = null veut dire « tous les logements ».
 * Avec un seul logement, c'est toujours celui-là (aucun filtre n'est affiché).
 */
export async function resolvePropertyFilter(param?: string | string[] | null) {
  const all = await listProperties();
  const id = Number(typeof param === "string" ? param : undefined);
  const current = all.length === 1 ? all[0] : (all.find((p) => p.id === id) ?? null);
  return { all, current, multi: all.length > 1 };
}

// Couleur de repère par logement (calendrier « tous les logements »), dans l'ordre de création.
const DOTS = ["bg-sky-500", "bg-violet-500", "bg-rose-500", "bg-lime-500", "bg-orange-500", "bg-cyan-500", "bg-fuchsia-500", "bg-stone-500"];
export function propertyDot(all: { id: number }[], id: number) {
  const i = all.findIndex((p) => p.id === id);
  return DOTS[(i < 0 ? 0 : i) % DOTS.length];
}
