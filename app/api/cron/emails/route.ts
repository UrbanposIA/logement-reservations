import { runWelcomeEmails } from "@/lib/email/welcome";

// Tâche planifiée Vercel (vercel.json, chaque matin) : e-mail d'accueil aux clients dont le lien
// d'accès vient de s'ouvrir (Paramètres → E-mails aux clients). Protégée par CRON_SECRET.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Non autorisé", { status: 401 });
  }
  return Response.json(await runWelcomeEmails());
}
