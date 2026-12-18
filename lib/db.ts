import { PrismaClient } from "@prisma/client";
import { currentOrgId, setBaseClient } from "@/lib/tenant";

/**
 * Accès à la base, cloisonné par espace client.
 *
 * Chaque requête sur une table d'espace tourne dans une petite transaction qui fixe app.org_id :
 *  - les règles RLS de la base ne laissent passer que les lignes de cet espace
 *    (rôle casaraku_app ; le rôle postgres, propriétaire des tables, les ignore) ;
 *  - les nouvelles lignes reçoivent cet espace par défaut (colonne organizationId).
 * Sans espace connu, ces requêtes sont refusées.
 *
 * Tables communes (connexion) : Organization, Membership, Session. User est commun sans espace
 * (connexion), limité aux membres de l'espace sinon.
 */

const globalForPrisma = globalThis as unknown as { basePrisma?: PrismaClient };

/** Client brut : réservé à lib/tenant.ts et aux tâches qui listent les espaces. */
// APP_DATABASE_URL : connexion avec le rôle casaraku_app (soumis à RLS). Sans elle, DATABASE_URL.
// Retirer la variable sur Vercel suffit à revenir en arrière.
const url = process.env.APP_DATABASE_URL || process.env.DATABASE_URL;
export const basePrisma =
  globalForPrisma.basePrisma ?? new PrismaClient(url ? { datasources: { db: { url } } } : undefined);
if (process.env.NODE_ENV !== "production") globalForPrisma.basePrisma = basePrisma;
setBaseClient(basePrisma);

const SHARED_MODELS = new Set(["Organization", "Membership", "Session"]);

export const prisma = basePrisma.$extends({
  name: "espace-client",
  query: {
    $allModels: {
      async $allOperations({ model, args, query }) {
        if (SHARED_MODELS.has(model)) return query(args);
        const orgId = await currentOrgId();
        if (orgId === null) {
          if (model === "User") return query(args);
          throw new Error(`Accès à ${model} sans espace client`);
        }
        const [, result] = await basePrisma.$transaction([
          basePrisma.$executeRaw`SELECT set_config('app.org_id', ${String(orgId)}, true)`,
          query(args),
        ]);
        return result;
      },
    },
  },
});
