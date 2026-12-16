"use client";

import { useState, useTransition } from "react";
import { reopenAnomaly, resolveAnomaly } from "@/lib/edl-actions";

/** Traiter une anomalie (avec une note : remplacé, facturé au client…) ou la rouvrir. */
export function AnomalyActions({ id, resolved }: { id: number; resolved: boolean }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (resolved) {
    return (
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => void (await reopenAnomaly(id)))}
        className="text-xs text-stone-500 underline"
      >
        Rouvrir
      </button>
    );
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-secondary px-3 py-1.5 text-sm">
        Marquer comme traitée
      </button>
    );
  }
  return (
    <form
      className="flex w-full flex-wrap gap-2"
      action={() =>
        start(async () => {
          const res = await resolveAnomaly(id, note);
          if (!res.ok) setError(res.error);
        })
      }
    >
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={1000}
        autoFocus
        placeholder="Ce qui a été fait (remplacé, retenu sur la caution…)"
        className="min-w-0 flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
      />
      <button disabled={pending} className="btn-primary px-3 py-1.5 text-sm">
        Valider
      </button>
      <button type="button" onClick={() => setOpen(false)} className="text-sm text-stone-500">
        Annuler
      </button>
      {error && <p className="w-full text-xs text-rose-700">{error}</p>}
    </form>
  );
}
