"use client";

import { useMemo, useState, useTransition } from "react";
import {
  deleteEntryPhoto,
  markCategoryOk,
  saveCheck,
  submitInventory,
  uploadEntryPhoto,
} from "@/lib/guest/actions";
import {
  deleteExitPhoto,
  markExitCategoryOk,
  saveExitCheck,
  submitExit,
  uploadExitPhoto,
} from "@/lib/guest/exit-actions";
import { STATUS_LABELS, type CheckStatus } from "@/lib/guest/format";
import { PhotoStrip, type Photo } from "@/components/guest/PhotoStrip";

type Item = { id: number; category: string; name: string; expectedQty: number; photoUrl?: string | null };
type Check = { itemId: number; status: string; qty: number | null; comment: string | null };
type Target = { kind: "entree"; token: string } | { kind: "sortie"; reservationId: number };
type CheckInput = { itemId: number; status: CheckStatus; qty: number | null; comment: string | null };

/** Les mêmes opérations, pour le client (lien) ou pour le ménage (compte). */
function api(t: Target) {
  if (t.kind === "entree") {
    return {
      save: (i: CheckInput) => saveCheck(t.token, i),
      allOk: (c: string) => markCategoryOk(t.token, c),
      upload: (fd: FormData) => uploadEntryPhoto(t.token, fd),
      remove: (id: number) => deleteEntryPhoto(t.token, id),
    };
  }
  return {
    save: (i: CheckInput) => saveExitCheck(t.reservationId, i),
    allOk: (c: string) => markExitCategoryOk(t.reservationId, c),
    upload: (fd: FormData) => uploadExitPhoto(t.reservationId, fd),
    remove: (id: number) => deleteExitPhoto(t.reservationId, id),
  };
}

const BUTTONS: { status: CheckStatus; label: string; on: string }[] = [
  { status: "ok", label: "OK", on: "bg-emerald-600 text-white border-emerald-600" },
  { status: "manquant", label: "Manquant", on: "bg-amber-500 text-white border-amber-500" },
  { status: "abime", label: "Abîmé", on: "bg-rose-600 text-white border-rose-600" },
];

export function InventoryChecklist({
  target,
  items,
  initialChecks,
  photos,
  locked,
  entryHints,
}: {
  target: Target;
  items: Item[];
  initialChecks: Check[];
  photos: Photo[];
  locked: boolean;
  /** Sortie : ce que le client avait signalé à l'entrée, par élément. */
  entryHints?: Record<number, { status: string; comment: string | null }>;
}) {
  const a = useMemo(() => api(target), [target]);
  const isEntry = target.kind === "entree";
  const [checks, setChecks] = useState<Record<number, Check>>(
    () => Object.fromEntries(initialChecks.map((c) => [c.itemId, c])),
  );
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(locked);
  const [pending, startTransition] = useTransition();

  const groups = useMemo(() => {
    const m = new Map<string, Item[]>();
    for (const it of items) {
      if (!m.has(it.category)) m.set(it.category, []);
      m.get(it.category)!.push(it);
    }
    return [...m.entries()];
  }, [items]);

  const checkedCount = items.filter((it) => checks[it.id]).length;
  const issues = items.filter((it) => checks[it.id] && checks[it.id].status !== "ok");
  const readOnly = done || locked;
  const photosFor = (itemId: number | null) => photos.filter((p) => p.itemId === itemId);

  function update(itemId: number, patch: Partial<Check>, persist = true) {
    const prev: Check | undefined = checks[itemId];
    const base: Check = prev ?? { itemId, status: "ok", qty: null, comment: null };
    const next: Check = { ...base, ...patch };
    if (next.status === "ok") {
      next.qty = null;
      next.comment = null;
    }
    setChecks((c) => ({ ...c, [itemId]: next }));
    if (!persist) return;
    startTransition(async () => {
      const res = await a.save({
        itemId,
        status: next.status as CheckStatus,
        qty: next.qty,
        comment: next.comment,
      });
      if (!res.ok) {
        setError(res.error);
        setChecks((c) => {
          const copy = { ...c };
          if (prev) copy[itemId] = prev;
          else delete copy[itemId];
          return copy;
        });
      } else setError(null);
    });
  }

  function allOk(category: string, catItems: Item[]) {
    const missing = catItems.filter((it) => !checks[it.id]);
    setChecks((c) => {
      const copy = { ...c };
      for (const it of missing) copy[it.id] = { itemId: it.id, status: "ok", qty: null, comment: null };
      return copy;
    });
    startTransition(async () => {
      const res = await a.allOk(category);
      if (!res.ok) setError(res.error);
    });
  }

  function uploadFor(itemId: number | null) {
    return (fd: FormData) => {
      if (itemId) fd.append("itemId", String(itemId));
      return a.upload(fd);
    };
  }

  if (items.length === 0) {
    return <p className="text-stone-500">L&apos;inventaire de ce logement n&apos;a pas encore été préparé.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="sticky top-14 z-10 -mx-4 bg-stone-50/95 px-4 py-2 backdrop-blur">
        <div className="flex items-center justify-between text-sm">
          <span>
            {checkedCount} / {items.length} vérifiés
          </span>
          {issues.length > 0 && <span className="text-amber-700">{issues.length} remarque(s)</span>}
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-200">
          <div
            className="h-full bg-emerald-600 transition-all"
            style={{ width: `${(checkedCount / items.length) * 100}%` }}
          />
        </div>
      </div>

      {readOnly && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
          {isEntry
            ? "Merci, votre état des lieux d'entrée a été validé et transmis au propriétaire."
            : "État des lieux de sortie validé et transmis au propriétaire."}
        </div>
      )}

      {groups.map(([category, catItems]) => (
        <section key={category} className="rounded-2xl border border-stone-200 bg-white">
          <header className="flex items-center justify-between gap-2 border-b border-stone-100 px-4 py-3">
            <h3 className="font-semibold">{category}</h3>
            {!readOnly && catItems.some((it) => !checks[it.id]) && (
              <button
                type="button"
                onClick={() => allOk(category, catItems)}
                className="rounded-full border border-stone-300 px-3 py-1 text-xs hover:bg-stone-100"
              >
                Tout est OK
              </button>
            )}
          </header>
          <ul className="divide-y divide-stone-100">
            {catItems.map((it) => {
              const c = checks[it.id];
              const hint = entryHints?.[it.id];
              return (
                <li key={it.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-3">
                      {it.photoUrl && (
                        <a href={it.photoUrl} target="_blank" rel="noreferrer" className="shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={it.photoUrl} alt={it.name} loading="lazy" className="h-11 w-11 rounded-lg border border-stone-200 object-cover" />
                        </a>
                      )}
                      <span>
                        {it.name}
                        {it.expectedQty > 1 && <span className="text-stone-500"> × {it.expectedQty}</span>}
                        {hint && hint.status !== "ok" && (
                          <span className="block text-xs text-amber-700">
                            Signalé à l&apos;entrée : {STATUS_LABELS[hint.status] ?? hint.status}
                            {hint.comment ? ` (« ${hint.comment} »)` : ""}
                          </span>
                        )}
                      </span>
                    </span>
                    <div className="flex gap-1" role="group" aria-label={`État : ${it.name}`}>
                      {BUTTONS.map((b) => (
                        <button
                          key={b.status}
                          type="button"
                          disabled={readOnly}
                          aria-pressed={c?.status === b.status}
                          onClick={() => update(it.id, { status: b.status })}
                          className={`rounded-full border px-3 py-1 text-xs transition disabled:opacity-60 ${
                            c?.status === b.status ? b.on : "border-stone-300 bg-white text-stone-700"
                          }`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {c && c.status !== "ok" && (
                    <div className="mt-2 space-y-2">
                      <div className="flex flex-wrap gap-2">
                        {c.status === "manquant" && it.expectedQty > 1 && (
                          <label className="flex items-center gap-1 text-sm">
                            Présents :
                            <input
                              type="number"
                              min={0}
                              max={it.expectedQty}
                              disabled={readOnly}
                              value={c.qty ?? ""}
                              onChange={(e) =>
                                update(it.id, { qty: e.target.value === "" ? null : Number(e.target.value) }, false)
                              }
                              onBlur={() => update(it.id, {})}
                              className="w-16 rounded-lg border border-stone-300 px-2 py-1"
                            />
                          </label>
                        )}
                        <input
                          type="text"
                          placeholder="Précisez (facultatif)"
                          disabled={readOnly}
                          value={c.comment ?? ""}
                          maxLength={500}
                          onChange={(e) => update(it.id, { comment: e.target.value }, false)}
                          onBlur={() => update(it.id, {})}
                          className="min-w-0 flex-1 rounded-lg border border-stone-300 px-2 py-1 text-sm"
                        />
                      </div>
                      <PhotoStrip
                        photos={photosFor(it.id)}
                        readOnly={readOnly}
                        label="Photo"
                        onUpload={uploadFor(it.id)}
                        onDelete={a.remove}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <section className="space-y-2 rounded-2xl border border-stone-200 bg-white p-4">
        <h3 className="font-semibold">Photos générales</h3>
        {!readOnly && (
          <p className="text-sm text-stone-600">
            {isEntry
              ? "Facultatif : une photo de chaque pièce à votre arrivée, ou de tout ce qui vous semble utile."
              : "Facultatif : une photo de chaque pièce après le départ."}
          </p>
        )}
        <PhotoStrip photos={photosFor(null)} readOnly={readOnly} onUpload={uploadFor(null)} onDelete={a.remove} />
        {readOnly && photosFor(null).length === 0 && <p className="text-sm text-stone-500">Aucune photo.</p>}
      </section>

      {error && <p className="text-sm text-rose-700">{error}</p>}

      {!readOnly && (
        <form
          className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4"
          action={(fd) => {
            startTransition(async () => {
              const generalComment = String(fd.get("generalComment") ?? "");
              const res =
                target.kind === "entree"
                  ? await submitInventory(target.token, {
                      signatureName: String(fd.get("signatureName") ?? ""),
                      generalComment,
                    })
                  : await submitExit(target.reservationId, { generalComment });
              if (res.ok) {
                setDone(true);
                setError(null);
              } else setError(res.error);
            });
          }}
        >
          <h3 className="font-semibold">Valider l&apos;état des lieux</h3>
          <p className="text-sm text-stone-600">
            Une fois validé, l&apos;état des lieux est envoyé au propriétaire et ne peut plus être modifié.
          </p>
          <textarea
            name="generalComment"
            rows={2}
            maxLength={2000}
            placeholder="Remarque générale (facultatif)"
            className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          {isEntry && (
            <input
              name="signatureName"
              required
              minLength={2}
              maxLength={120}
              placeholder="Votre nom, en guise de signature"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          )}
          <button
            type="submit"
            disabled={pending || checkedCount < items.length}
            className="w-full rounded-full bg-stone-900 px-4 py-2 text-white disabled:opacity-40"
          >
            {checkedCount < items.length
              ? `Encore ${items.length - checkedCount} élément(s) à vérifier`
              : "Valider et envoyer"}
          </button>
        </form>
      )}
    </div>
  );
}
