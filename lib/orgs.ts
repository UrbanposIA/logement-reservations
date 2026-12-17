import "server-only";
import { basePrisma } from "@/lib/db";
import { runWithOrg } from "@/lib/tenant";

/** Tâches planifiées : exécute fn dans chaque espace, l'un après l'autre (une erreur n'arrête pas les autres). */
export async function forEachOrg<T>(fn: (orgId: number) => Promise<T>) {
  const orgs = await basePrisma.organization.findMany({ select: { id: true }, orderBy: { id: "asc" } });
  const results: { orgId: number; result?: T; error?: string }[] = [];
  for (const { id } of orgs) {
    try {
      results.push({ orgId: id, result: await runWithOrg(id, () => fn(id)) });
    } catch (e) {
      console.error(`Espace ${id} :`, e);
      results.push({ orgId: id, error: e instanceof Error ? e.message : String(e) });
    }
  }
  return results;
}
