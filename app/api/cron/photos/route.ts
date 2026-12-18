import { purgeExpiredPhotos } from "@/lib/photo-retention";
import { forEachOrg } from "@/lib/orgs";

// Tâche planifiée Vercel (vercel.json, chaque nuit) : supprime les photos d'état des lieux
// plus anciennes que la durée choisie dans Paramètres. Protégée par CRON_SECRET.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Non autorisé", { status: 401 });
  }
  const results = await forEachOrg(() => purgeExpiredPhotos());
  const deleted = results.reduce((n, r) => n + (r.result ?? 0), 0);
  return Response.json({ deleted, results });
}
