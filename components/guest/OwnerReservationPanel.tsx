import { getReservationGuestActivity } from "@/lib/guest/owner-data";
import { formatDateTime, STATUS_LABELS } from "@/lib/guest/format";
import { MessageThread } from "@/components/guest/MessageThread";
import { card } from "@/components/guest/ui";

/** Sur la fiche réservation du propriétaire : état des lieux du client et messages. */
export async function OwnerReservationPanel({ reservationId }: { reservationId: number }) {
  const { itemCount, checks, submission, messages } = await getReservationGuestActivity(reservationId);
  const issues = checks.filter((c) => c.status !== "ok");

  return (
    <div className="space-y-4">
      <section className={card}>
        <h2 className="mb-2 font-semibold">État des lieux d&apos;entrée</h2>
        {submission ? (
          <p className="text-sm text-emerald-700">
            Validé le {formatDateTime(submission.submittedAt)} par « {submission.signatureName} ».
          </p>
        ) : checks.length > 0 ? (
          <p className="text-sm text-amber-700">
            En cours : {checks.length} / {itemCount} éléments vérifiés, pas encore validé.
          </p>
        ) : (
          <p className="text-sm text-stone-500">Pas encore commencé.</p>
        )}
        {submission?.generalComment && (
          <p className="mt-2 whitespace-pre-line rounded-lg bg-stone-50 p-2 text-sm">{submission.generalComment}</p>
        )}
        {issues.length > 0 ? (
          <ul className="mt-3 divide-y divide-stone-100 text-sm">
            {issues.map((c) => (
              <li key={c.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>
                  <span className="text-stone-500">{c.item.category} · </span>
                  {c.item.name}
                  {c.qty != null && (
                    <span className="text-stone-500">
                      {" "}
                      ({c.qty} sur {c.item.expectedQty})
                    </span>
                  )}
                  {c.comment && <span className="block text-stone-600">« {c.comment} »</span>}
                </span>
                <span
                  className={`h-fit rounded-full px-2 py-0.5 text-xs text-white ${
                    c.status === "abime" ? "bg-rose-600" : "bg-amber-500"
                  }`}
                >
                  {STATUS_LABELS[c.status] ?? c.status}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          checks.length > 0 && <p className="mt-2 text-sm text-stone-600">Aucun problème signalé.</p>
        )}
      </section>

      <section className={card}>
        <h2 className="mb-2 font-semibold">Messages du client</h2>
        <MessageThread reservationId={reservationId} messages={messages} />
      </section>
    </div>
  );
}
