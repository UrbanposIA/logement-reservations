import Link from "next/link";
import type { AnomalyView } from "@/lib/edl-data";
import { formatDayShort, formatDateTime } from "@/lib/dates";
import { clientName } from "@/lib/format";
import { AnomalyActions } from "@/components/edl/AnomalyActions";
import { CheckPill, Thumbs } from "@/components/edl/ui";

/** Une anomalie : quoi, quand, qui l'a signalée, photos, et ce qui a été fait. */
// showProperty : nom du logement (liste « tous les logements » quand il y en a plusieurs).
export function AnomalyCard({ a, showStay = true, showProperty = false }: { a: AnomalyView; showStay?: boolean; showProperty?: boolean }) {
  const resolved = a.status === "traitee";
  const what = a.item ? a.item.name : a.title;
  return (
    <li className={`card space-y-2 p-4 ${resolved ? "opacity-75" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-medium">
            {what}
            {a.item && a.qty != null && (
              <span className="text-sm font-normal text-stone-500">
                ({a.qty} sur {a.item.expectedQty})
              </span>
            )}
            <CheckPill status={a.kind} />
            {a.newSinceEntry && (
              <span className="rounded-full bg-stone-900 px-2 py-0.5 text-xs text-white">Nouveau depuis l&apos;entrée</span>
            )}
          </div>
          <div className="text-sm text-stone-500">
            {showProperty && <>{a.reservation.property.name} · </>}
            {a.item && <>{a.item.category} · </>}
            {a.phase === "entree" ? "Signalé par le client à l'arrivée" : "Signalé au départ (ménage)"}
            {showStay && (
              <>
                {" · "}
                <Link href={`/proprio/etats-des-lieux/${a.reservationId}`} className="text-teal-700 hover:underline">
                  {clientName(a.reservation.client)}, {formatDayShort(a.reservation.checkIn)} → {formatDayShort(a.reservation.checkOut)}
                </Link>
              </>
            )}
          </div>
        </div>
        {!resolved && <AnomalyActions id={a.id} resolved={false} />}
      </div>
      {a.comment && <p className="text-sm text-stone-700">« {a.comment} »</p>}
      <Thumbs photos={a.photos} />
      {resolved && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          <span>
            Traitée {a.resolvedAt ? `le ${formatDateTime(a.resolvedAt)}` : ""}
            {a.resolution ? ` : ${a.resolution}` : ""}
          </span>
          <AnomalyActions id={a.id} resolved />
        </div>
      )}
    </li>
  );
}
