"use client";

import { useActionState } from "react";
import { Trash2 } from "lucide-react";
import { deleteProperty, type FormState } from "../actions";

// Supprimer un logement : seulement s'il n'a plus de réservation, après confirmation.
export default function DeletePropertyButton({ id, name, reservations }: { id: number; name: string; reservations: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(deleteProperty, {});
  const blocked = reservations > 0;
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending || blocked}
          className="btn-danger inline-flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
          onClick={(e) => {
            const ok = window.confirm(
              `Supprimer définitivement « ${name} » ?\n\nSes infos maison, son inventaire et ses photos seront effacés. Cette action est irréversible.`,
            );
            if (!ok) e.preventDefault();
          }}
        >
          <Trash2 className="h-4 w-4" aria-hidden />
          {pending ? "Suppression…" : "Supprimer ce logement"}
        </button>
        {blocked && (
          <span className="text-xs text-stone-500">
            Ce logement a {reservations} réservation{reservations > 1 ? "s" : ""} : supprimez-les ou changez-les de logement avant de pouvoir le supprimer.
          </span>
        )}
      </div>
      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
    </form>
  );
}
