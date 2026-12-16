"use client";

import type { GuestText } from "@/lib/guest/i18n";
import { useRef, useState } from "react";
import { compressImage } from "@/components/guest/compressImage";

export type Photo = { id: number; itemId: number | null; anomalyId?: number | null; url: string };

const LIMIT = 4.4 * 1024 * 1024;

/** Vignettes + bouton d'ajout de photo (appareil photo sur mobile). */
export function PhotoStrip({
  photos,
  readOnly,
  label = "Ajouter une photo",
  t,
  onUpload,
  onDelete,
}: {
  photos: Photo[];
  readOnly: boolean;
  label?: string;
  /** Textes traduits (page client) ; français par défaut. */
  t?: Pick<GuestText, "deletePhoto" | "photoTooBig" | "sending">;
  onUpload: (fd: FormData) => Promise<{ ok: true; id: number } | { ok: false; error: string }>;
  onDelete: (id: number) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [local, setLocal] = useState<Photo[]>([]);
  const [removed, setRemoved] = useState<number[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const shown = [...photos, ...local].filter((p) => !removed.includes(p.id));

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    for (const file of Array.from(files)) {
      const blob = await compressImage(file);
      if (blob.size > LIMIT) {
        setError(t?.photoTooBig ?? "Photo trop lourde, même réduite.");
        continue;
      }
      const fd = new FormData();
      const name = blob === file ? file.name : "photo.jpg";
      fd.append("file", blob, name);
      const res = await onUpload(fd);
      if (res.ok) setLocal((l) => [...l, { id: res.id, itemId: null, url: URL.createObjectURL(blob) }]);
      else setError(res.error);
    }
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  if (readOnly && shown.length === 0) return null;

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        {shown.map((p) => (
          <div key={p.id} className="relative">
            <a href={p.url} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="Photo" className="h-16 w-16 rounded-lg border border-stone-200 object-cover" />
            </a>
            {!readOnly && (
              <button
                type="button"
                aria-label={t?.deletePhoto ?? "Supprimer la photo"}
                onClick={async () => {
                  const res = await onDelete(p.id);
                  if (res.ok) setRemoved((r) => [...r, p.id]);
                  else setError(res.error ?? "Suppression impossible.");
                }}
                className="absolute -right-1.5 -top-1.5 h-5 w-5 rounded-full bg-stone-800 text-xs leading-5 text-white"
              >
                ×
              </button>
            )}
          </div>
        ))}
        {!readOnly && (
          <label
            className={`flex h-16 cursor-pointer items-center justify-center rounded-lg border border-dashed border-stone-300 px-3 text-xs text-stone-600 hover:bg-stone-100 ${
              busy ? "opacity-50" : ""
            }`}
          >
            {busy ? (t?.sending ?? "Envoi…") : `📷 ${label}`}
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              multiple
              disabled={busy}
              className="sr-only"
              onChange={(e) => onFiles(e.target.files)}
            />
          </label>
        )}
      </div>
      {error && <p className="text-xs text-rose-700">{error}</p>}
    </div>
  );
}
