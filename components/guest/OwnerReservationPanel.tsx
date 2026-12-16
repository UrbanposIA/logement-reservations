import { getReservationGuestActivity } from "@/lib/guest/owner-data";
import type { PhotoView } from "@/lib/guest/data";
import { formatDateTime, STATUS_LABELS } from "@/lib/guest/format";
import { MessageThread } from "@/components/guest/MessageThread";
import { card } from "@/components/guest/ui";

type CheckRow = {
  id: number;
  itemId: number;
  status: string;
  qty: number | null;
  comment: string | null;
  item: { category: string; name: string; expectedQty: number };
};

/** Sur la fiche réservation du propriétaire : états des lieux d'entrée et de sortie, et messages. */
export async function OwnerReservationPanel({ reservationId, showMessages = true }: { reservationId: number; showMessages?: boolean }) {
  const a = await getReservationGuestActivity(reservationId);
  const entryIssueIds = new Set(a.checks.filter((c) => c.status !== "ok").map((c) => c.itemId));

  return (
    <div className="space-y-4">
      <section className={card}>
        <h2 className="mb-2 font-semibold">État des lieux d&apos;entrée (client)</h2>
        {a.submission ? (
          <p className="text-sm text-emerald-700">
            Validé le {formatDateTime(a.submission.submittedAt)} par « {a.submission.signatureName} ».
          </p>
        ) : (
          <Progress done={a.checks.length} total={a.itemCount} />
        )}
        {a.submission?.generalComment && <Comment text={a.submission.generalComment} />}
        <IssueList checks={a.checks} photos={a.entryPhotos} />
        <Photos photos={a.entryPhotos.filter((p) => p.itemId === null && !p.anomalyId)} title="Photos générales" />
      </section>

      <section className={card}>
        <h2 className="mb-2 font-semibold">État des lieux de sortie (ménage)</h2>
        {a.exitSubmission ? (
          <p className="text-sm text-emerald-700">
            Validé le {formatDateTime(a.exitSubmission.submittedAt)}
            {a.exitSubmission.user ? ` par ${a.exitSubmission.user.name || a.exitSubmission.user.email}` : ""}.
          </p>
        ) : (
          <Progress done={a.exitChecks.length} total={a.itemCount} />
        )}
        {a.exitSubmission?.generalComment && <Comment text={a.exitSubmission.generalComment} />}
        <IssueList checks={a.exitChecks} photos={a.exitPhotos} newSince={entryIssueIds} />
        <Photos photos={a.exitPhotos.filter((p) => p.itemId === null && !p.anomalyId)} title="Photos générales" />
      </section>

      {showMessages && (
        <section className={card}>
          <h2 className="mb-2 font-semibold">Messages du client</h2>
          <MessageThread reservationId={reservationId} messages={a.messages} />
        </section>
      )}
    </div>
  );
}

function Progress({ done, total }: { done: number; total: number }) {
  if (done === 0) return <p className="text-sm text-stone-500">Pas encore commencé.</p>;
  return (
    <p className="text-sm text-amber-700">
      En cours : {done} / {total} éléments vérifiés, pas encore validé.
    </p>
  );
}

function Comment({ text }: { text: string }) {
  return <p className="mt-2 whitespace-pre-line rounded-lg bg-stone-50 p-2 text-sm">{text}</p>;
}

/** Éléments signalés manquants ou abîmés. newSince : à la sortie, ce qui n'était pas signalé à l'entrée. */
function IssueList({ checks, photos, newSince }: { checks: CheckRow[]; photos: PhotoView[]; newSince?: Set<number> }) {
  const issues = checks.filter((c) => c.status !== "ok");
  if (checks.length > 0 && issues.length === 0) {
    return <p className="mt-2 text-sm text-stone-600">Aucun problème signalé.</p>;
  }
  if (issues.length === 0) return null;
  return (
    <ul className="mt-3 divide-y divide-stone-100 text-sm">
      {issues.map((c) => (
        <li key={c.id} className="space-y-2 py-2">
          <div className="flex flex-wrap justify-between gap-2">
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
            <span className="flex h-fit gap-1">
              {newSince && !newSince.has(c.itemId) && (
                <span className="rounded-full bg-stone-900 px-2 py-0.5 text-xs text-white">Nouveau depuis l&apos;entrée</span>
              )}
              <span
                className={`rounded-full px-2 py-0.5 text-xs text-white ${
                  c.status === "abime" ? "bg-rose-600" : "bg-amber-500"
                }`}
              >
                {STATUS_LABELS[c.status] ?? c.status}
              </span>
            </span>
          </div>
          <Photos photos={photos.filter((p) => p.itemId === c.itemId)} />
        </li>
      ))}
    </ul>
  );
}

function Photos({ photos, title }: { photos: PhotoView[]; title?: string }) {
  if (photos.length === 0) return null;
  return (
    <div className="mt-2">
      {title && <p className="mb-1 text-xs font-medium text-stone-500">{title}</p>}
      <div className="flex flex-wrap gap-2">
        {photos.map((p) => (
          <a key={p.id} href={p.url} target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt="Photo d'état des lieux" className="h-20 w-20 rounded-lg border border-stone-200 object-cover" />
          </a>
        ))}
      </div>
    </div>
  );
}
