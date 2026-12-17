import Link from "next/link";
import { prisma } from "@/lib/db";
import { accessWindow } from "@/lib/access";
import { formatDateTime, formatDayLong, todayUTC } from "@/lib/dates";
import { emailConfig } from "@/lib/email/resend";
import { welcomeBlocker } from "@/lib/email/welcome";
import { LANG_NAMES, isLang } from "@/lib/guest/i18n";
import ConfirmButton from "../../ConfirmButton";
import { sendWelcomeNow } from "./email-actions";

type R = Parameters<typeof accessWindow>[0] & {
  id: number;
  status: string;
  ownerStay: boolean;
  welcomeEmailAt: Date | null;
  client: { email: string };
};

/** Encadré « E-mail au client » de la fiche réservation : état, bouton (Re)envoyer, historique. */
export async function EmailPanel({ r, flash }: { r: R; flash?: string }) {
  const [cfg, logs] = await Promise.all([
    emailConfig(),
    prisma.emailLog.findMany({ where: { reservationId: r.id }, orderBy: { createdAt: "desc" }, take: 10 }),
  ]);
  const blocker = welcomeBlocker(r);
  const { opensAt } = accessWindow(r);
  const lastError = logs[0]?.status === "erreur" ? logs[0].error : null;

  let status: string;
  if (blocker) status = blocker;
  else if (r.welcomeEmailAt) status = `E-mail d'accueil envoyé le ${formatDateTime(r.welcomeEmailAt)} à ${r.client.email}.`;
  else if (!cfg.key) status = "Pas encore envoyé. Les e-mails ne sont pas configurés.";
  else if (cfg.auto && r.status === "confirmee" && r.checkIn < todayUTC()) status = "Pas envoyé : le séjour a déjà commencé.";
  else if (cfg.auto && r.status === "confirmee" && opensAt <= todayUTC())
    status = `Lien déjà ouvert : envoi automatique au prochain passage (chaque matin vers 8 h), à ${r.client.email}.`;
  else if (cfg.auto && r.status === "confirmee") status = `Envoi automatique prévu le ${formatDayLong(opensAt)} (ouverture du lien), à ${r.client.email}.`;
  else if (cfg.auto) status = "Pas d'envoi automatique tant que la réservation n'est pas confirmée.";
  else status = "Pas encore envoyé. L'envoi automatique est coupé dans Paramètres.";

  return (
    <section id="email" className="card scroll-mt-4 space-y-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">E-mail au client</h2>
        <Link href="/proprio/parametres#emails" className="text-teal-700 hover:underline">Réglages et texte</Link>
      </div>
      {flash === "envoye" && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800">E-mail envoyé.</p>}
      {flash === "erreur" && lastError && <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700">Échec de l&apos;envoi : {lastError}</p>}
      <p className="text-stone-700">{status}</p>
      {!blocker && cfg.key && (
        <form action={sendWelcomeNow.bind(null, r.id)}>
          <ConfirmButton
            className="btn-secondary"
            message={`${r.welcomeEmailAt ? "Renvoyer" : "Envoyer maintenant"} l'e-mail avec le lien du séjour à ${r.client.email} ?`}
          >
            {r.welcomeEmailAt ? "Renvoyer l'e-mail" : "Envoyer maintenant"}
          </ConfirmButton>
        </form>
      )}
      {logs.length > 0 && (
        <ul className="space-y-1 border-t border-stone-100 pt-3 text-stone-600">
          {logs.map((l) => (
            <li key={l.id}>
              <span className={l.status === "envoye" ? "text-emerald-700" : "text-red-700"}>{l.status === "envoye" ? "✓ Envoyé" : "✗ Échec"}</span>{" "}
              le {formatDateTime(l.createdAt)} à {l.to}
              {isLang(l.lang) && ` (${LANG_NAMES[l.lang]})`}, {l.auto ? "automatique" : "à la main"}
              {l.error && <span className="block text-xs text-red-700">{l.error}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
