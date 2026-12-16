import { purgeExpiredPhotos } from "@/lib/photo-retention";

// Tâche planifiée Vercel (vercel.json, chaque nuit) : supprime les photos d'état des lieux
// plus anciennes que la durée choisie dans Paramètres. Protégée par CRON_SECRET.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Non autorisé", { status: 401 });
  }
  const deleted = await purgeExpiredPhotos();
  return Response.json({ deleted });
}
