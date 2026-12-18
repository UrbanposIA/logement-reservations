import "server-only";
import { requireOrgId } from "@/lib/tenant";

/**
 * Filtre Prisma « membre de l'espace en cours », à ajouter à chaque requête sur les comptes (User).
 * La base fait la même vérification (RLS) ; ce filtre la double dans le code.
 */
export async function memberOfCurrentOrg() {
  const organizationId = await requireOrgId();
  return { memberships: { some: { organizationId } } };
}
