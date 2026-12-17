import { prisma } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { addDays, todayUTC } from "@/lib/dates";
import { isLang } from "@/lib/guest/i18n";
import { appUrl, renderWelcome } from "@/lib/email/welcome";

// Aperçu de l'e-mail d'accueil d'un logement (séjour fictif), pour la page Paramètres.
export async function GET(request: Request) {
  const user = await getUser();
  if (!user || user.role !== "proprietaire") return new Response("Non autorisé", { status: 401 });
  const url = new URL(request.url);
  const lang = isLang(url.searchParams.get("lang")) ? (url.searchParams.get("lang") as "fr" | "en" | "nl") : "fr";
  const property = await prisma.property.findUnique({ where: { id: Number(url.searchParams.get("logement")) || 0 } });
  if (!property) return new Response("Logement introuvable", { status: 404 });
  const today = todayUTC();
  const mail = renderWelcome(
    {
      checkIn: addDays(today, property.guestDaysBefore),
      checkOut: addDays(today, property.guestDaysBefore + 3),
      accessToken: "exemple",
      client: { firstName: "Camille", lastName: "Exemple", email: "", language: lang },
      property,
    },
    `${await appUrl()}/apercu/${property.id}`,
    lang,
  );
  const banner = `<div style="font-family:sans-serif;font-size:13px;background:#fef3c7;padding:8px 12px">Aperçu — Objet : <b>${mail.subject.replace(/</g, "&lt;")}</b></div>`;
  return new Response(mail.html.replace(/<body([^>]*)>/, `<body$1>${banner}`), {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
