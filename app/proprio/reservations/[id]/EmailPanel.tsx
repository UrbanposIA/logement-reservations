import Link from "next/link";
import { prisma } from "@/lib/db";
import { accessWindow } from "@/lib/access";
import { addDays, formatDateTime, formatDayLong, todayUTC } from "@/lib/dates";
import { emailConfig } from "@/lib/email/send";
import { emailBlocker, kindEnabled } from "@/lib/email/guest-email";
import { EMAIL_KINDS, isEmailKind, KINDS, type EmailKind } from "@/lib/email/kinds";
import { LANG_NAMES, isLang } from "@/lib/guest/i18n";
import ConfirmButton from "../../ConfirmButton";
import { sendEmailNow } from "./email-actions";

type R = Parameters<typeof accessWindow>[0] & {
  id: number;
  status: string;
  ownerStay: boolean;
  welcomeEmailAt: Date | null;
  reminderEmailAt: Date | null;
  departureEmailAt: Date | null;
  reviewEmailAt: Date | null;
  client: { email: string };
};

/** Encadré « E-mails au client » de la fiche réservation : chaque message, son état, (Re)envoyer, historique. */
export async function EmailPanel({ r, flash }: { r: R; flash?: string }) {
  const [cfg, logs] = await Promise.all([
    emailConfig(),
    prisma.emailLog.findMany({ where: { reservationId: r.id }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  const blocker = emailBlocker(r);
  const today = todayUTC();
  const lastError = logs[0]?.status === "erreur" ? logs[0].error : null;

  /** Date prévue de l'envoi automatique de ce message. */
  function plannedDay(kind: EmailKind): Date {
    if (kind === "bienvenue") return accessWindow(r).opensAt;
    if (kind === "veille") return addDays(r.checkIn, -1);
    if (kind === "depart") return r.checkOut;
    return addDays(r.checkOut, 1);
  }

  function status(kind: EmailKind): string {
    const sent = r[KINDS[kind].sentField];
    if (sent) return `Envoyé le ${formatDateTime(sent)}.`;
    if (!cfg.ready) return "Pas envoyé : les e-mails ne sont pas configurés.";
    if (!kindEnabled(cfg, kind)) return "Envoi automatique coupé dans Paramètres.";
    if (r.status !== "confirmee") return "Pas d'envoi automatique tant que la réservation n'est pas confirmée.";
    const day = kind === "bienvenue" && plannedDay(kind) < today ? today : plannedDay(kind);
    const last = kind === "bienvenue" ? r.checkIn : kind === "avis" ? addDays(r.checkOut, 3) : day;
    if (today > last) return "Pas envoyé : la date est passée.";
    if (kind === "veille" && cfg.auto && !r.welcomeEmailAt && accessWindow(r).opensAt >= day)
      return "Remplacé par l'e-mail d'accueil, qui part le même jour.";
    if (day.getTime() === today.getTime()) return "Prévu ce matin (vers 8 h) ou au prochain passage.";
    return `Prévu le ${formatDayLong(day)} vers 8 h.`;
  }

  return (
    <section id="email" className="card scroll-mt-4 space-y-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">E-mails au client</h2>
        <Link href="/proprio/parametres#emails" className="text-teal-700 hover:underline">Réglages et textes</Link>
      </div>
      {flash === "envoye" && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800">E-mail envoyé.</p>}
      {flash === "erreur" && lastError && <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700">Échec de l&apos;envoi : {lastError}</p>}
      {blocker ? (
        <p className="text-stone-700">{blocker}</p>
      ) : (
        <>
          <p className="text-stone-500">À {r.client.email}</p>
          <ul className="divide-y divide-stone-100">
            {EMAIL_KINDS.map((kind) => {
              const sent = r[KINDS[kind].sentField];
              return (
                <li key={kind} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div>
                    <div className="font-medium">{KINDS[kind].label}</div>
                    <div className="text-stone-600">{status(kind)}</div>
                  </div>
                  {cfg.ready && (
                    <form action={sendEmailNow.bind(null, r.id, kind)}>
                      <ConfirmButton
                        className="btn-secondary px-3 py-1.5 text-sm"
                        message={`${sent ? "Renvoyer" : "Envoyer maintenant"} l'e-mail « ${KINDS[kind].label} » à ${r.client.email} ?`}
                      >
                        {sent ? "Renvoyer" : "Envoyer"}
                      </ConfirmButton>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
      {logs.length > 0 && (
        <ul className="space-y-1 border-t border-stone-100 pt-3 text-stone-600">
          {logs.map((l) => (
            <li key={l.id}>
              <span className={l.status === "envoye" ? "text-emerald-700" : "text-red-700"}>{l.status === "envoye" ? "✓ Envoyé" : "✗ Échec"}</span>{" "}
              {isEmailKind(l.kind) ? `« ${KINDS[l.kind].label} »` : ""} le {formatDateTime(l.createdAt)} à {l.to}
              {isLang(l.lang) && ` (${LANG_NAMES[l.lang]})`}, {l.auto ? "automatique" : "à la main"}
              {l.error && <span className="block text-xs text-red-700">{l.error}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
