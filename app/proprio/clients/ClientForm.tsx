"use client";

import Link from "next/link";
import { useActionState } from "react";
import { saveClient, type FormState } from "../actions";
import ClientFields from "../ClientFields";

export default function ClientForm({ initial }: { initial?: Record<string, string> }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveClient, {});
  const v = state.values ?? initial ?? {};
  return (
    <form key={state.n ?? 0} action={action} className="card space-y-5">
      {initial?.id && <input type="hidden" name="id" value={initial.id} />}
      <ClientFields v={v} />
      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <div className="flex gap-3">
        <button disabled={pending} className="btn-primary">{pending ? "Enregistrement…" : "Enregistrer"}</button>
        <Link href={initial?.id ? `/proprio/clients/${initial.id}` : "/proprio/clients"} className="btn-secondary">Annuler</Link>
      </div>
    </form>
  );
}
