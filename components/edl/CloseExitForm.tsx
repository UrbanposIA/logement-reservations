"use client";

import { useState, useTransition } from "react";
import { closeExit, reopenExit } from "@/lib/edl-actions";
import { SignaturePad } from "@/components/SignaturePad";

/** Le propriétaire relit la sortie puis la clôture en signant. */
export function CloseExitForm({ reservationId, openAnomalies }: { reservationId: number; openAnomalies: number }) {
  const [signature, setSignature] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="space-y-3"
      action={() =>
        start(async () => {
          if (!signature) return setError("Signez dans le cadre pour clôturer.");
          const res = await closeExit(reservationId, { note, signature });
          if (!res.ok) setError(res.error);
        })
      }
    >
      {openAnomalies > 0 && (
        <p className="text-sm text-amber-800">
          {openAnomalies} anomalie{openAnomalies > 1 ? "s" : ""} encore à traiter. Vous pouvez clôturer quand même : elles
          restent dans la liste des anomalies.
        </p>
      )}
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        maxLength={2000}
        placeholder="Conclusion (facultatif) : ex. caution rendue intégralement, verre cassé retenu…"
        className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
      />
      <SignaturePad onChange={setSignature} disabled={pending} />
      <button disabled={pending || !signature} className="btn-primary w-full py-2.5 disabled:opacity-40">
        {pending ? "Clôture…" : signature ? "Clôturer l'état des lieux" : "Signez pour clôturer"}
      </button>
      {error && <p className="text-sm text-rose-700">{error}</p>}
    </form>
  );
}

export function ReopenExitButton({ reservationId }: { reservationId: number }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (confirm("Rouvrir cet état des lieux ? Votre signature de clôture sera retirée.")) start(async () => void (await reopenExit(reservationId)));
      }}
      className="text-xs text-stone-500 underline"
    >
      Rouvrir
    </button>
  );
}
