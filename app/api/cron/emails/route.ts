import { runScheduledEmails } from "@/lib/email/guest-email";
import { forEachOrg } from "@/lib/orgs";

// Tâche planifiée Vercel (vercel.json, chaque matin vers 8 h) : e-mails programmés aux clients
// (accueil, veille de l'arrivée, jour du départ, avis ; Paramètres → E-mails aux clients).
// Protégée par CRON_SECRET.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Non autorisé", { status: 401 });
  }
  return Response.json(await forEachOrg(() => runScheduledEmails()));
}
