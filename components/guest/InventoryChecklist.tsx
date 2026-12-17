"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import {
  deleteEntryPhoto,
  markCategoryOk,
  saveCheck,
  submitInventory,
  uploadEntryPhoto,
} from "@/lib/guest/actions";
import {
  deleteExitPhoto,
  deleteExitProblem,
  markExitCategoryOk,
  reportExitProblem,
  saveExitCheck,
  submitExit,
  uploadExitPhoto,
} from "@/lib/guest/exit-actions";
import { STATUS_LABELS, type CheckStatus } from "@/lib/guest/format";
import { GUEST_TEXT, type GuestText, type Lang } from "@/lib/guest/i18n";
import { PhotoStrip, type Photo } from "@/components/guest/PhotoStrip";
import { SignaturePad } from "@/components/SignaturePad";

type Item = { id: number; category: string; categoryLabel?: string; name: string; expectedQty: number; photoUrl?: string | null };
type Check = { itemId: number; status: string; qty: number | null; comment: string | null };
type Target = { kind: "entree"; token: string } | { kind: "sortie"; reservationId: number };
type CheckInput = { itemId: number; status: CheckStatus; qty: number | null; comment: string | null };
export type Problem = { id: number; title: string; comment: string | null };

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

const BUTTONS: { status: CheckStatus; label: (t: GuestText) => string; on: string }[] = [
  { status: "ok", label: (t) => t.statusOk, on: "bg-emerald-600 text-white border-emerald-600" },
  { status: "manquant", label: (t) => t.statusMissing, on: "bg-amber-500 text-white border-amber-500" },
  { status: "abime", label: (t) => t.statusDamaged, on: "bg-rose-600 text-white border-rose-600" },
];

const MODE_KEY = "edl-mode";

export function InventoryChecklist({
  target,
  items,
  initialChecks,
  photos,
  locked,
  entryHints,
  problems = [],
  defaultSignatureName = "",
  lang = "fr",
  preview = false,
}: {
  target: Target;
  items: Item[];
  initialChecks: Check[];
  photos: Photo[];
  locked: boolean;
  /** Sortie : ce que le client avait signalé à l'entrée, par élément. */
  entryHints?: Record<number, { status: string; comment: string | null }>;
  /** Sortie : problèmes hors inventaire déjà signalés. */
  problems?: Problem[];
  defaultSignatureName?: string;
  /** Entrée : langue des textes (la sortie reste en français). */
  lang?: Lang;
  /** Aperçu du propriétaire : tout en lecture seule, sans message « validé ». */
  preview?: boolean;
}) {
  const a = useMemo(() => api(target), [target]);
  const isEntry = target.kind === "entree";
  const t = GUEST_TEXT[isEntry ? lang : "fr"];
  const [checks, setChecks] = useState<Record<number, Check>>(
    () => Object.fromEntries(initialChecks.map((c) => [c.itemId, c])),
  );
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(locked);
  const [pending, startTransition] = useTransition();
  const [signature, setSignature] = useState<string | null>(null);

  // Sortie : mode « pièce par pièce » (une famille par écran, gros boutons) ou liste complète.
  const [mode, setMode] = useState<"pieces" | "liste">(isEntry ? "liste" : "pieces");
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (isEntry) return;
    const saved = localStorage.getItem(MODE_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- préférence lue après le rendu serveur
    if (saved === "liste" || saved === "pieces") setMode(saved);
  }, [isEntry]);
  function changeMode(m: "pieces" | "liste") {
    setMode(m);
    localStorage.setItem(MODE_KEY, m);
  }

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
  const readOnly = done || locked || preview;
  const photosFor = (itemId: number | null) => photos.filter((p) => p.itemId === itemId && !p.anomalyId);
  const stepper = !isEntry && mode === "pieces" && !readOnly;
  const lastStep = groups.length; // écran final : photos, problèmes, validation

  function goTo(s: number) {
    setStep(Math.max(0, Math.min(lastStep, s)));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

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
    if (missing.length === 0) return;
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
    return <p className="text-stone-500">{t.noInventory}</p>;
  }

  const itemRow = (it: Item, big: boolean) => {
    const c = checks[it.id];
    const hint = entryHints?.[it.id];
    return (
      <li key={it.id} className={big ? "px-4 py-4" : "px-4 py-3"}>
        <div className={big ? "space-y-3" : "flex flex-wrap items-center justify-between gap-2"}>
          <span className="flex items-center gap-3">
            {it.photoUrl && (
              <a href={it.photoUrl} target="_blank" rel="noreferrer" className="shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={it.photoUrl}
                  alt={it.name}
                  loading="lazy"
                  className={`${big ? "h-14 w-14" : "h-11 w-11"} rounded-lg border border-stone-200 object-cover`}
                />
              </a>
            )}
            <span className={big ? "text-base font-medium" : ""}>
              {it.name}
              {it.expectedQty > 1 && <span className="font-normal text-stone-500"> × {it.expectedQty}</span>}
              {hint && hint.status !== "ok" && (
                <span className="block text-xs font-normal text-amber-700">
                  Signalé à l&apos;entrée : {STATUS_LABELS[hint.status] ?? hint.status}
                  {hint.comment ? ` (« ${hint.comment} »)` : ""}
                </span>
              )}
            </span>
          </span>
          <div className={big ? "grid grid-cols-3 gap-2" : "flex gap-1"} role="group" aria-label={t.stateOf(it.name)}>
            {BUTTONS.map((b) => (
              <button
                key={b.status}
                type="button"
                disabled={readOnly}
                aria-pressed={c?.status === b.status}
                onClick={() => update(it.id, { status: b.status })}
                className={`border transition disabled:opacity-60 ${
                  big ? "h-12 rounded-xl text-sm font-medium" : "rounded-full px-3 py-1 text-xs"
                } ${c?.status === b.status ? b.on : "border-stone-300 bg-white text-stone-700"}`}
              >
                {b.label(t)}
              </button>
            ))}
          </div>
        </div>
        {c && c.status !== "ok" && (
          <div className="mt-2 space-y-2">
            <div className="flex flex-wrap gap-2">
              {c.status === "manquant" && it.expectedQty > 1 && (
                <label className="flex items-center gap-1 text-sm">
                  {t.present}
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={it.expectedQty}
                    disabled={readOnly}
                    value={c.qty ?? ""}
                    onChange={(e) => update(it.id, { qty: e.target.value === "" ? null : Number(e.target.value) }, false)}
                    onBlur={() => update(it.id, {})}
                    className="w-16 rounded-lg border border-stone-300 px-2 py-1"
                  />
                </label>
              )}
              <input
                type="text"
                placeholder={isEntry ? t.specify : "Que s'est-il passé ? (facultatif)"}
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
              label={t.photo}
              t={t}
              onUpload={uploadFor(it.id)}
              onDelete={a.remove}
            />
          </div>
        )}
      </li>
    );
  };

  const groupSection = ([category, catItems]: [string, Item[]], big: boolean) => (
    <section key={category} className="rounded-2xl border border-stone-200 bg-white">
      <header className="flex items-center justify-between gap-2 border-b border-stone-100 px-4 py-3">
        <h3 className={big ? "text-lg font-semibold" : "font-semibold"}>{catItems[0]?.categoryLabel ?? category}</h3>
        {!readOnly && !big && catItems.some((it) => !checks[it.id]) && (
          <button
            type="button"
            onClick={() => allOk(category, catItems)}
            className="rounded-full border border-stone-300 px-3 py-1 text-xs hover:bg-stone-100"
          >
            {t.allOk}
          </button>
        )}
      </header>
      <ul className="divide-y divide-stone-100">{catItems.map((it) => itemRow(it, big))}</ul>
    </section>
  );

  const generalPhotos = (
    <section className="space-y-2 rounded-2xl border border-stone-200 bg-white p-4">
      <h3 className="font-semibold">{t.generalPhotos}</h3>
      {!readOnly && (
        <p className="text-sm text-stone-600">
          {isEntry
            ? t.generalPhotosHelp
            : "Facultatif : une photo de chaque pièce après le départ."}
        </p>
      )}
      <PhotoStrip photos={photosFor(null)} readOnly={readOnly} label={t.addPhoto} t={t} onUpload={uploadFor(null)} onDelete={a.remove} />
      {readOnly && photosFor(null).length === 0 && <p className="text-sm text-stone-500">{t.noPhoto}</p>}
    </section>
  );

  const submitForm = !readOnly && (
    <form
      className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4"
      action={(fd) => {
        startTransition(async () => {
          const generalComment = String(fd.get("generalComment") ?? "");
          const signatureName = String(fd.get("signatureName") ?? "");
          if (!signature) {
            setError(t.signFirst);
            return;
          }
          const res =
            target.kind === "entree"
              ? await submitInventory(target.token, { signatureName, signature, generalComment })
              : await submitExit(target.reservationId, { signatureName, signature, generalComment });
          if (res.ok) {
            setDone(true);
            setError(null);
          } else setError(res.error);
        });
      }}
    >
      <h3 className="font-semibold">{t.validateTitle}</h3>
      <p className="text-sm text-stone-600">
        {t.validateHelp}
      </p>
      <textarea
        name="generalComment"
        rows={2}
        maxLength={2000}
        placeholder={t.generalComment}
        className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
      />
      <input
        name="signatureName"
        required
        minLength={2}
        maxLength={120}
        defaultValue={defaultSignatureName}
        placeholder={t.yourName}
        autoComplete="name"
        className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
      />
      <SignaturePad onChange={setSignature} disabled={pending} t={t} />
      <button
        type="submit"
        disabled={pending || checkedCount < items.length || !signature}
        className="w-full rounded-full bg-stone-900 px-4 py-3 text-white disabled:opacity-40"
      >
        {checkedCount < items.length
          ? t.remaining(items.length - checkedCount)
          : !signature
            ? t.signToValidate
            : pending
              ? t.sending
              : t.validate}
      </button>
    </form>
  );

  const problemsSection = !isEntry && (
    <ProblemReports
      reservationId={(target as { reservationId: number }).reservationId}
      initial={problems}
      photos={photos}
      readOnly={readOnly}
      onUpload={a.upload}
      onDelete={a.remove}
    />
  );

  const progress = (
    <div className="sticky top-14 z-10 -mx-4 bg-stone-50/95 px-4 py-2 backdrop-blur lg:top-0">
      <div className="flex items-center justify-between text-sm">
        <span>
          {t.checked(checkedCount, items.length)}
        </span>
        {issues.length > 0 && <span className="text-amber-700">{t.remarks(issues.length)}</span>}
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-200">
        <div className="h-full bg-emerald-600 transition-all" style={{ width: `${(checkedCount / items.length) * 100}%` }} />
      </div>
      {stepper && (
        <div className="-mx-1 mt-2 flex gap-1.5 overflow-x-auto pb-1">
          {groups.map(([category, catItems], i) => {
            const complete = catItems.every((it) => checks[it.id]);
            const hasIssue = catItems.some((it) => checks[it.id] && checks[it.id].status !== "ok");
            return (
              <button
                key={category}
                type="button"
                onClick={() => goTo(i)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs ring-1 ${
                  i === step
                    ? "bg-stone-900 text-white ring-stone-900"
                    : complete
                      ? hasIssue
                        ? "bg-amber-50 text-amber-800 ring-amber-200"
                        : "bg-emerald-50 text-emerald-800 ring-emerald-200"
                      : "bg-white text-stone-600 ring-stone-200"
                }`}
              >
                {complete && "✓ "}
                {catItems[0]?.categoryLabel ?? category}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => goTo(lastStep)}
            className={`shrink-0 rounded-full px-3 py-1 text-xs ring-1 ${
              step === lastStep ? "bg-stone-900 text-white ring-stone-900" : "bg-white text-stone-600 ring-stone-200"
            }`}
          >
            Valider
          </button>
        </div>
      )}
    </div>
  );

  const modeSwitch = !isEntry && !readOnly && (
    <div className="flex gap-1 rounded-full bg-stone-100 p-1 text-sm">
      {(["pieces", "liste"] as const).map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => changeMode(m)}
          className={`flex-1 rounded-full px-3 py-1.5 ${mode === m ? "bg-white font-medium shadow-sm" : "text-stone-600"}`}
        >
          {m === "pieces" ? "Pièce par pièce" : "Liste complète"}
        </button>
      ))}
    </div>
  );

  if (stepper) {
    const current = groups[step];
    const remaining = current ? current[1].filter((it) => !checks[it.id]).length : 0;
    return (
      <div className="space-y-4">
        {modeSwitch}
        {progress}
        {current ? (
          groupSection(current, true)
        ) : (
          <>
            {generalPhotos}
            {problemsSection}
            {submitForm}
          </>
        )}
        {error && <p className="text-sm text-rose-700">{error}</p>}
        {current && (
          <div className="sticky bottom-0 -mx-4 flex gap-2 border-t border-stone-200 bg-stone-50/95 px-4 py-3 backdrop-blur">
            <button
              type="button"
              onClick={() => goTo(step - 1)}
              disabled={step === 0}
              className="h-12 rounded-xl border border-stone-300 bg-white px-4 text-sm disabled:opacity-40"
            >
              ←
            </button>
            {remaining > 0 ? (
              <button
                type="button"
                onClick={() => {
                  allOk(current[0], current[1]);
                  goTo(step + 1);
                }}
                className="h-12 flex-1 rounded-xl bg-emerald-600 text-sm font-medium text-white"
              >
                Le reste est OK ({remaining}) → suivant
              </button>
            ) : (
              <button
                type="button"
                onClick={() => goTo(step + 1)}
                className="h-12 flex-1 rounded-xl bg-stone-900 text-sm font-medium text-white"
              >
                {step + 1 < groups.length ? `Suivant : ${groups[step + 1][0]} →` : "Terminer →"}
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {modeSwitch}
      {progress}

      {readOnly && !preview && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
          {isEntry
            ? t.done
            : "État des lieux de sortie validé et transmis au propriétaire."}
        </div>
      )}

      {groups.map((g) => groupSection(g, false))}
      {generalPhotos}
      {problemsSection}
      {error && <p className="text-sm text-rose-700">{error}</p>}
      {submitForm}
    </div>
  );
}

/** Sortie : signaler un problème hors inventaire (tache, meuble, appareil…), avec photo. */
function ProblemReports({
  reservationId,
  initial,
  photos,
  readOnly,
  onUpload,
  onDelete,
}: {
  reservationId: number;
  initial: Problem[];
  photos: Photo[];
  readOnly: boolean;
  onUpload: (fd: FormData) => Promise<{ ok: true; id: number } | { ok: false; error: string }>;
  onDelete: (id: number) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [list, setList] = useState<Problem[]>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);

  if (readOnly && list.length === 0) return null;

  return (
    <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4">
      <div>
        <h3 className="font-semibold">Autres problèmes</h3>
        {!readOnly && (
          <p className="text-sm text-stone-600">
            Une tache, un meuble abîmé, un appareil en panne… Chaque signalement est envoyé au propriétaire comme une alerte.
          </p>
        )}
      </div>
      {list.length > 0 && (
        <ul className="space-y-3">
          {list.map((p) => (
            <li key={p.id} className="space-y-2 rounded-xl border border-rose-200 bg-rose-50/50 p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-medium">{p.title}</div>
                  {p.comment && <div className="text-sm text-stone-600">{p.comment}</div>}
                </div>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() =>
                      startTransition(async () => {
                        const res = await deleteExitProblem(reservationId, p.id);
                        if (res.ok) setList((l) => l.filter((x) => x.id !== p.id));
                        else setError(res.error);
                      })
                    }
                    className="text-xs text-rose-700 underline"
                  >
                    Retirer
                  </button>
                )}
              </div>
              <PhotoStrip
                photos={photos.filter((ph) => ph.anomalyId === p.id)}
                readOnly={readOnly}
                label="Photo"
                onUpload={(fd) => {
                  fd.append("anomalyId", String(p.id));
                  return onUpload(fd);
                }}
                onDelete={onDelete}
              />
            </li>
          ))}
        </ul>
      )}
      {!readOnly &&
        (open ? (
          <form
            className="space-y-2"
            action={(fd) =>
              startTransition(async () => {
                const input = { title: String(fd.get("title") ?? ""), comment: String(fd.get("comment") ?? "") };
                const res = await reportExitProblem(reservationId, input);
                if (res.ok) {
                  setList((l) => [...l, { id: res.id, title: input.title.trim(), comment: input.comment.trim() || null }]);
                  setOpen(false);
                  setError(null);
                } else setError(res.error);
              })
            }
          >
            <input
              name="title"
              required
              minLength={2}
              maxLength={120}
              placeholder="Quoi ? (ex. tache sur le canapé)"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <textarea
              name="comment"
              rows={2}
              maxLength={1000}
              placeholder="Détails (facultatif)"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <p className="text-xs text-stone-500">Vous pourrez ajouter une photo juste après.</p>
            <div className="flex gap-2">
              <button disabled={pending} className="rounded-full bg-stone-900 px-4 py-2 text-sm text-white disabled:opacity-50">
                Signaler
              </button>
              <button type="button" onClick={() => setOpen(false)} className="rounded-full border border-stone-300 px-4 py-2 text-sm">
                Annuler
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="w-full rounded-xl border border-dashed border-rose-300 px-4 py-3 text-sm font-medium text-rose-700 hover:bg-rose-50"
          >
            + Signaler un problème
          </button>
        ))}
      {error && <p className="text-sm text-rose-700">{error}</p>}
    </section>
  );
}
