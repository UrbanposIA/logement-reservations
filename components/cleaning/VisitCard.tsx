import Link from "next/link";
import type { VisitRow } from "@/lib/external-visits";
import { tradeOf } from "@/lib/external-visits";
import { deleteExternalVisit, setExternalVisitDone } from "@/lib/external-visit-actions";
import { formatDayLong, formatDayShort } from "@/lib/dates";
import ConfirmButton from "@/app/proprio/ConfirmButton";

/** Passage d'une société externe. owner = boutons fait / supprimer ; sinon lecture seule (ménage). */
export default function VisitCard({ v, owner, showProperty }: { v: VisitRow; owner: boolean; showProperty: boolean }) {
  const trade = tradeOf(v.trade);
  const done = v.status === "faite";
  return (
    <li className={`card space-y-2 p-4 ${done ? "opacity-75" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="font-medium">
            <span aria-hidden className="mr-1.5">{trade.emoji}</span>
            {v.company}
            <span className="font-normal text-stone-500"> · {trade.label}</span>
          </div>
          <div className="text-sm text-stone-600">
            {formatDayLong(v.date)}
            {v.time && <> · {v.time}</>}
            {showProperty && <> · {v.property.name}</>}
            {v.phone && (
              <>
                {" · "}
                <a href={`tel:${v.phone.replace(/[^\d+]/g, "")}`} className="text-teal-700 hover:underline">{v.phone}</a>
              </>
            )}
          </div>
          {v.stay && !done && (
            <div className="mt-1 text-sm text-amber-800">
              Logement occupé ce jour-là (séjour{" "}
              {owner ? (
                <Link href={`/proprio/reservations/${v.stay.id}`} className="underline">{v.stay.lastName}</Link>
              ) : (
                v.stay.lastName
              )}
              , départ le {formatDayShort(v.stay.checkOut)}){owner ? " : pensez à prévenir le client." : "."}
            </div>
          )}
        </div>
        <span className={`rounded-full px-2.5 py-0.5 text-sm ${done ? "bg-emerald-50 text-emerald-800" : "bg-sky-50 text-sky-800"}`}>
          {done ? "Passé ✓" : "Prévu"}
        </span>
      </div>
      {v.note && <p className="whitespace-pre-wrap rounded-lg bg-stone-50 px-3 py-2 text-sm text-stone-700">{v.note}</p>}
      {owner && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <form action={setExternalVisitDone.bind(null, v.id, !done)}>
            <button className={done ? "text-stone-500 underline hover:text-stone-700" : "btn-secondary"}>
              {done ? "Remettre à « prévu »" : "Marquer comme passé"}
            </button>
          </form>
          <form action={deleteExternalVisit.bind(null, v.id, false)}>
            <ConfirmButton className="text-rose-700 hover:underline" message="Supprimer ce passage ?">Supprimer</ConfirmButton>
          </form>
          {v.seriesId && (
            <form action={deleteExternalVisit.bind(null, v.id, true)}>
              <ConfirmButton className="text-rose-700 hover:underline" message="Supprimer ce passage et tous les suivants de la série ?">
                Supprimer ce passage et les suivants
              </ConfirmButton>
            </form>
          )}
        </div>
      )}
    </li>
  );
}
