"use client";

import { useRef, useState } from "react";
import { compressImage } from "@/components/guest/compressImage";

const LIMIT = 4.4 * 1024 * 1024;

/**
 * Choix d'une ou plusieurs images : réduites dans le navigateur puis envoyées une par une.
 * children reçoit `busy` pour afficher l'état d'envoi.
 */
export function ImagePicker({
  onUpload,
  multiple = false,
  maxSide = 1600,
  className = "",
  label,
  children,
}: {
  onUpload: (fd: FormData) => Promise<{ ok: true } | { ok: false; error: string }>;
  multiple?: boolean;
  maxSide?: number;
  className?: string;
  label: string;
  children: (busy: boolean) => React.ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    for (const file of Array.from(files)) {
      const blob = await compressImage(file, maxSide);
      if (blob.size > LIMIT) {
        setError("Image trop lourde, même réduite.");
        continue;
      }
      const fd = new FormData();
      fd.append("file", blob, blob === file ? file.name : "image.jpg");
      const res = await onUpload(fd);
      if (!res.ok) setError(res.error);
    }
    setBusy(false);
    if (ref.current) ref.current.value = "";
  }

  return (
    <>
      <label className={`cursor-pointer ${busy ? "pointer-events-none opacity-60" : ""} ${className}`} title={label} aria-label={label}>
        {children(busy)}
        <input ref={ref} type="file" accept="image/*" multiple={multiple} disabled={busy} className="sr-only" onChange={(e) => onFiles(e.target.files)} />
      </label>
      {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
    </>
  );
}
