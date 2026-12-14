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
