import Link from "next/link";
import type { PlanningTask } from "@/lib/cleaning";
import { userLabel } from "@/lib/cleaning";
import { assignCleaningTask, saveCleaningNote, setCleaningDone } from "@/lib/cleaning-actions";
import { formatDateTime, formatDayLong, formatDayShort, toDayString } from "@/lib/dates";
import { guests } from "@/lib/format";
import AutoSubmitSelect from "./AutoSubmitSelect";

type User = { id: number; name: string; email: string; role: string };

/** Délai entre le départ et la prochaine arrivée : c'est ce qui fixe l'urgence du ménage. */
function arrivalLine(t: PlanningTask) {
  const a = t.nextArrival;
  if (!a) return { text: "Aucune arrivée prévue ensuite", urgent: false };
  const sameDay = toDayString(a.checkIn) === toDayString(t.date);
  const who = `${a.lastName ? `séjour ${a.lastName}, ` : ""}${guests(a)}`;
  if (sameDay) {
    return {
      text: `Arrivée le jour même${t.property.checkInTime ? ` à ${t.property.checkInTime}` : ""} (${who})`,
      urgent: true,
    };
  }
  return { text: `Prochaine arrivée le ${formatDayShort(a.checkIn)} (${who})`, urgent: false };
}

export default function TaskCard({
  t,
  mode,
  users = [],
  showProperty,
  canExit,
  me,
}: {
  t: PlanningTask;
  mode: "owner" | "cleaner";
  users?: User[];
  showProperty: boolean;
  canExit: boolean;
  me?: number;
}) {
  const done = t.status === "faite";
  const arrival = arrivalLine(t);
  const r = t.reservation;
  return (
    <li className={`card space-y-3 p-4 ${done ? "opacity-75" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="font-medium">
            {formatDayLong(t.date)}
            {showProperty && <span className="text-stone-500"> · {t.property.name}</span>}
          </div>
          <div className="text-sm text-stone-600">
            Départ {t.property.checkOutTime ? `avant ${t.property.checkOutTime}` : ""} · séjour{" "}
            {mode === "owner" ? (
              <Link href={`/proprio/reservations/${r.id}`} className="text-teal-700 hover:underline">{r.client.lastName || "sans nom"}</Link>
            ) : (
              r.client.lastName
            )}{" "}
            ({guests(r)}){r.ownerStay && " · occupation propriétaire"}
          </div>
          <div className={`mt-1 text-sm ${arrival.urgent && !done ? "font-medium text-amber-800" : "text-stone-500"}`}>
            {arrival.urgent && !done ? "⚠ " : ""}
            {arrival.text}
          </div>
        </div>
        {done ? (
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-sm text-emerald-800">Fait ✓</span>
        ) : (
          <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-sm text-sky-800">À faire</span>
        )}
      </div>

      {mode === "owner" ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-stone-600">Confié à</span>
          <form action={assignCleaningTask.bind(null, t.id)}>
            <AutoSubmitSelect
              name="assigneeId"
              label="Personne qui fait le ménage"
              defaultValue={String(t.assigneeId ?? "")}
              options={[
                { value: "", label: "Toute l'équipe" },
                ...users.map((u) => ({ value: String(u.id), label: `${userLabel(u)}${u.role === "menage" ? "" : " (propriétaire)"}` })),
              ]}
            />
          </form>
        </div>
      ) : (
        <div className="text-sm text-stone-600">
          {t.assigneeId == null ? "Pour toute l'équipe" : t.assigneeId === me ? "Pour vous" : `Pour ${t.assignee ? userLabel(t.assignee) : "—"}`}
        </div>
      )}

      {mode === "owner" ? (
        <form action={saveCleaningNote.bind(null, t.id)} className="flex flex-col gap-2 sm:flex-row">
          <input
            name="note"
            defaultValue={t.note}
            maxLength={2000}
            placeholder="Consigne pour l'équipe (lit bébé, draps en plus…)"
            className="input"
            aria-label="Consigne pour l'équipe"
          />
          <button className="btn-secondary shrink-0">Enregistrer</button>
        </form>
      ) : (
        t.note && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{t.note}</p>
      )}

      <div className="flex flex-wrap items-center gap-2 text-sm">
        {done ? (
          <>
            <span className="text-stone-500">
              Fait{t.doneBy ? ` par ${userLabel(t.doneBy)}` : ""}
              {t.doneAt ? ` · ${formatDateTime(t.doneAt)}` : ""}
            </span>
            <form action={setCleaningDone.bind(null, t.id, false)}>
              <button className="text-stone-500 underline hover:text-stone-700">Annuler</button>
            </form>
          </>
        ) : (
          <form action={setCleaningDone.bind(null, t.id, true)}>
            <button className="btn-primary">Ménage fait</button>
          </form>
        )}
        {canExit &&
          (r.exitSubmission ? (
            <Link href={`/menage/sorties/${r.id}`} className="text-emerald-700 hover:underline">État des lieux de sortie fait ✓</Link>
          ) : (
            <Link href={`/menage/sorties/${r.id}`} className="text-teal-700 hover:underline">État des lieux de sortie →</Link>
          ))}
      </div>
    </li>
  );
}
