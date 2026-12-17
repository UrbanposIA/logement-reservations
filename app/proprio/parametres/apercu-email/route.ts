import { prisma } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { isLang } from "@/lib/guest/i18n";
import { isEmailKind } from "@/lib/email/kinds";
import { appUrl, renderGuestEmail, sampleStay } from "@/lib/email/guest-email";

// Aperçu d'un e-mail au client d'un logement (séjour fictif), pour la page Paramètres.
export async function GET(request: Request) {
  const user = await getUser();
  if (!user || user.role !== "proprietaire") return new Response("Non autorisé", { status: 401 });
  const url = new URL(request.url);
  const lang = isLang(url.searchParams.get("lang")) ? (url.searchParams.get("lang") as "fr" | "en" | "nl") : "fr";
  const kindParam = url.searchParams.get("type");
  const kind = isEmailKind(kindParam) ? kindParam : "bienvenue";
  const property = await prisma.property.findUnique({ where: { id: Number(url.searchParams.get("logement")) || 0 } });
  if (!property) return new Response("Logement introuvable", { status: 404 });
  const mail = renderGuestEmail(kind, sampleStay(property, kind, "", lang), `${await appUrl()}/apercu/${property.id}`, lang);
  const banner = `<div style="font-family:sans-serif;font-size:13px;background:#fef3c7;padding:8px 12px">Aperçu — Objet : <b>${mail.subject.replace(/</g, "&lt;")}</b></div>`;
  return new Response(mail.html.replace(/<body([^>]*)>/, `<body$1>${banner}`), {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
