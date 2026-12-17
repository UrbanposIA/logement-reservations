import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { accessState, accessWindow } from "@/lib/access";
import { addDays, formatDateTime, formatDayLong, nights } from "@/lib/dates";
import { clientName, guests, shownStatus, STATUS_BADGE, STATUS_LABEL } from "@/lib/format";
import { baseUrl } from "@/lib/url";
import { deleteReservation, regenerateAccessToken } from "../../actions";
import CopyButton from "../../CopyButton";
import ConfirmButton from "../../ConfirmButton";
import { accessCodeFrom, accessCodeOf } from "@/lib/access-code";
import { PaymentsPanel } from "./PaymentsPanel";
import { EmailPanel } from "./EmailPanel";
import { OwnerReservationPanel } from "@/components/guest/OwnerReservationPanel";

export const metadata = { title: "Réservation" };

/** Ménage prévu après ce séjour (planning du ménage). */
async function CleaningBlock({ reservationId, cancelled }: { reservationId: number; cancelled: boolean }) {
  if (cancelled) return null;
  const t = await prisma.cleaningTask.findUnique({
    where: { reservationId },
    include: { assignee: { select: { name: true, email: true } } },
  });
  if (!t) return null;
  return (
    <section className="card flex flex-wrap items-center justify-between gap-2 text-sm">
      <div>
        <h2 className="font-semibold">Ménage après le départ</h2>
        <p className="text-stone-600">
          {formatDayLong(t.date)} · {t.assignee ? `confié à ${t.assignee.name || t.assignee.email}` : "toute l'équipe"} ·{" "}
          {t.status === "faite" ? "fait ✓" : "à faire"}
        </p>
      </div>
      <Link href="/proprio/menage" className="text-teal-700 hover:underline">Planning du ménage →</Link>
    </section>
  );
}

const ACCESS_TEXT = {
  ouvert: { label: "Lien actif", cls: "bg-teal-50 text-teal-800" },
  pas_encore: { label: "Pas encore ouvert", cls: "bg-sky-50 text-sky-800" },
  expire: { label: "Lien expiré", cls: "bg-stone-100 text-stone-600" },
  annule: { label: "Désactivé (réservation annulée)", cls: "bg-stone-100 text-stone-600" },
};

export default async function ReservationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lien?: string; paiement?: string; email?: string }>;
}) {
  await requireOwner();
  const id = Number((await params).id);
  const { lien, paiement, email } = await searchParams;
  const r = Number.isInteger(id) ? await prisma.reservation.findUnique({ where: { id }, include: { client: true, property: true } }) : null;
  if (!r) notFound();

  const link = `${await baseUrl()}/s/${r.accessToken}`;
  const state = accessState(r);
  const { opensAt, closesAt } = accessWindow(r);
  const n = nights(r.checkIn, r.checkOut);
  const code = accessCodeOf(r);
  const codeFrom = accessCodeFrom(r);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/proprio/reservations" className="text-sm text-teal-700 hover:underline">← Réservations</Link>
          <h1 className="mt-1 text-2xl font-semibold">{clientName(r.client)}</h1>
          <p className="text-stone-600">
            {formatDayLong(r.checkIn)} → {formatDayLong(r.checkOut)} · {n} nuit{n > 1 ? "s" : ""}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm ring-1 ${STATUS_BADGE[shownStatus(r)]}`}>{STATUS_LABEL[shownStatus(r)]}</span>
      </div>

      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Lien d&apos;accès du client</h2>
          <span className={`rounded-full px-2.5 py-0.5 text-xs ${ACCESS_TEXT[state].cls}`}>{ACCESS_TEXT[state].label}</span>
        </div>
        <p className="text-sm text-stone-600">
          À envoyer au client. Il donne accès aux infos de la maison, à l&apos;état des lieux d&apos;entrée et au bouton
          pour vous poser une question. Valable du {formatDayLong(opensAt)} au {formatDayLong(addDays(closesAt, -1))} inclus
          (<Link href={`/proprio/parametres?logement=${r.propertyId}`} className="text-teal-700 hover:underline">réglable dans Paramètres</Link>).
          Vous pouvez toujours ouvrir l&apos;aperçu, même en dehors de ces dates.
        </p>
        {lien === "nouveau" && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Nouveau lien créé. L&apos;ancien ne fonctionne plus.</p>
        )}
        <div className="flex flex-col gap-2 sm:flex-row">
          <input readOnly value={link} className="input font-mono text-xs" aria-label="Lien client" />
          <CopyButton text={link} label="Copier le lien" />
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <a href={link} target="_blank" rel="noreferrer noopener" className="btn-secondary">{state === "ouvert" ? "Voir comme le client" : "Aperçu client"}</a>
          <form action={regenerateAccessToken.bind(null, r.id)}>
            <ConfirmButton className="btn-secondary" message="Créer un nouveau lien ? L'ancien lien ne fonctionnera plus.">
              Générer un nouveau lien
            </ConfirmButton>
          </form>
        </div>
      </section>

      <Suspense fallback={<div className="card text-sm text-stone-500">Chargement…</div>}>
        <EmailPanel r={r} flash={email} />
      </Suspense>

      <section className="card grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <h2 className="mb-2 font-semibold">Séjour</h2>
          <dl className="space-y-1 text-stone-700">
            <div><dt className="inline text-stone-500">Logement : </dt><dd className="inline">{r.property.name}</dd></div>
            <div><dt className="inline text-stone-500">Personnes : </dt><dd className="inline">{guests(r)}</dd></div>
            {(r.property.checkInTime || r.property.checkOutTime) && (
              <div>
                <dt className="inline text-stone-500">Horaires : </dt>
                <dd className="inline">
                  {[r.property.checkInTime && `arrivée dès ${r.property.checkInTime}`, r.property.checkOutTime && `départ avant ${r.property.checkOutTime}`].filter(Boolean).join(", ")}
                </dd>
              </div>
            )}
            {code && (
              <div>
                <dt className="inline text-stone-500">Code d&apos;accès : </dt>
                <dd className="inline">
                  {code}
                  <span className="text-stone-500"> ({r.accessCode ? "propre à ce séjour" : "du logement"}, visible par le client dès le {formatDayLong(codeFrom)})</span>
                </dd>
              </div>
            )}
            <div><dt className="inline text-stone-500">Créée le : </dt><dd className="inline">{formatDateTime(r.createdAt)}</dd></div>
          </dl>
          {r.notes && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-stone-50 p-3 text-stone-700">{r.notes}</p>}
        </div>
        <div>
          <h2 className="mb-2 font-semibold">Client</h2>
          <div className="space-y-1 text-stone-700">
            <Link href={`/proprio/clients/${r.client.id}`} className="font-medium text-teal-700 hover:underline">{clientName(r.client)}</Link>
            {r.client.email && <div><a href={`mailto:${r.client.email}`} className="hover:underline">{r.client.email}</a></div>}
            {r.client.phone && <div><a href={`tel:${r.client.phone}`} className="hover:underline">{r.client.phone}</a></div>}
          </div>
        </div>
      </section>

      <section className="card text-sm">
        <h2 className="mb-2 font-semibold">Avant l&apos;arrivée</h2>
        {r.preArrivalAt ? (
          <>
            <dl className="grid gap-x-6 gap-y-1 text-stone-700 sm:grid-cols-2">
              {r.arrivalTime && <div><dt className="inline text-stone-500">Heure d&apos;arrivée prévue : </dt><dd className="inline font-medium">{r.arrivalTime}</dd></div>}
              {r.guestCount != null && <div><dt className="inline text-stone-500">Personnes : </dt><dd className="inline">{r.guestCount}</dd></div>}
              {r.vehiclePlate && <div><dt className="inline text-stone-500">Véhicule : </dt><dd className="inline font-mono">{r.vehiclePlate}</dd></div>}
            </dl>
            {r.guestRequests && <p className="mt-2 whitespace-pre-wrap rounded-lg bg-stone-50 p-3 text-stone-700">{r.guestRequests}</p>}
            <p className="mt-2 text-xs text-stone-500">Rempli par le client le {formatDateTime(r.preArrivalAt)}.</p>
          </>
        ) : (
          <p className="text-stone-500">
            Le client n&apos;a pas encore rempli le petit formulaire de sa page (heure d&apos;arrivée, nombre de personnes, véhicule, demandes).
          </p>
        )}
      </section>

      <CleaningBlock reservationId={r.id} cancelled={r.status === "annulee"} />

      <Suspense fallback={<div className="card text-sm text-stone-500">Chargement des paiements…</div>}>
        {r.ownerStay ? (
          <section className="card text-sm text-stone-600">
            <h2 className="mb-1 font-semibold text-stone-900">Paiements et caution</h2>
            Occupation propriétaire : rien à encaisser, pas de caution. Ce séjour est compté à part dans les{" "}
            <Link href="/proprio/statistiques" className="text-teal-700 hover:underline">statistiques</Link>.
          </section>
        ) : (
          <PaymentsPanel r={r} error={paiement === "erreur"} />
        )}
      </Suspense>

      <Suspense fallback={<div className="card text-sm text-stone-500">Chargement de l&apos;état des lieux et des messages…</div>}>
        <OwnerReservationPanel reservationId={r.id} />
      </Suspense>

      <div className="flex flex-wrap gap-3">
        <Link href={`/proprio/reservations/${r.id}/modifier`} className="btn-primary">Modifier</Link>
        <form action={deleteReservation.bind(null, r.id)}>
          <ConfirmButton
            className="btn-danger"
            message="Supprimer définitivement cette réservation ? Pour garder une trace, préférez le statut « Annulée »."
          >
            Supprimer
          </ConfirmButton>
        </form>
      </div>
    </div>
  );
}
