"use client";

import { useActionState } from "react";
import { saveProperty, type FormState } from "../actions";

export default function PropertyForm({ initial }: { initial?: { id: number; name: string; address: string } }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveProperty, {});
  const v = state.values ?? (initial ? { name: initial.name, address: initial.address } : {});
  return (
    <form key={state.n ?? 0} action={action} className="flex flex-col gap-2 sm:flex-row sm:items-end">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <div className="flex-1">
        <label className="label">Nom</label>
        <input name="name" defaultValue={v.name} required className="input" placeholder="ex. Villa des Pins" />
      </div>
      <div className="flex-[2]">
        <label className="label">Adresse</label>
        <input name="address" defaultValue={v.address} className="input" />
      </div>
      <button disabled={pending} className="btn-primary">{initial ? "Enregistrer" : "Ajouter"}</button>
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
    </form>
  );
}
