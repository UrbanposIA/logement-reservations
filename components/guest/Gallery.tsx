"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { GUEST_TEXT, type Lang } from "@/lib/guest/i18n";

type Photo = { id: number; url: string; caption: string };

/** Galerie de la page client : grande photo de couverture, vignettes, affichage plein écran. */
export function Gallery({ photos, lang = "fr" }: { photos: Photo[]; lang?: Lang }) {
  const t = GUEST_TEXT[lang];
  const [index, setIndex] = useState<number | null>(null);
  const n = photos.length;

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIndex(null);
      if (e.key === "ArrowRight") setIndex((i) => (i === null ? i : (i + 1) % n));
      if (e.key === "ArrowLeft") setIndex((i) => (i === null ? i : (i - 1 + n) % n));
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [index, n]);

  if (n === 0) return null;
  const rest = photos.slice(1, 5);

  return (
    <>
      <div className={`grid gap-2 overflow-hidden rounded-2xl ${rest.length ? "grid-cols-4 grid-rows-2" : ""}`}>
        <button type="button" onClick={() => setIndex(0)} className={`relative ${rest.length ? "col-span-4 row-span-2 sm:col-span-3" : ""}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photos[0].url} alt={photos[0].caption || "Le logement"} className="aspect-[16/10] h-full w-full object-cover" />
        </button>
        {rest.slice(0, 2).map((p, i) => (
          <button key={p.id} type="button" onClick={() => setIndex(i + 1)} className="relative hidden sm:block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt={p.caption || "Le logement"} className="h-full w-full object-cover" />
            {i === 1 && n > 3 && (
              <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-sm font-medium text-white">+{n - 3}</span>
            )}
          </button>
        ))}
      </div>
      {n > 1 && (
        <button type="button" onClick={() => setIndex(0)} className="mt-2 text-sm font-medium text-teal-700 sm:hidden">
          {t.seePhotos(n)}
        </button>
      )}

      {index !== null && (
        <div role="dialog" aria-modal="true" aria-label={t.photosAria} className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white">
          <div className="flex items-center justify-between p-3">
            <span className="text-sm text-white/70">{index + 1} / {n}</span>
            <button type="button" onClick={() => setIndex(null)} aria-label={t.close} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10">
              <X className="h-6 w-6" />
            </button>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photos[index].url} alt={photos[index].caption || "Le logement"} className="max-h-full max-w-full rounded-lg object-contain" />
            {n > 1 && (
              <>
                <button type="button" onClick={() => setIndex((index - 1 + n) % n)} aria-label={t.prevPhoto} className="absolute left-2 flex h-11 w-11 items-center justify-center rounded-full bg-black/40 hover:bg-black/60">
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <button type="button" onClick={() => setIndex((index + 1) % n)} aria-label={t.nextPhoto} className="absolute right-2 flex h-11 w-11 items-center justify-center rounded-full bg-black/40 hover:bg-black/60">
                  <ChevronRight className="h-6 w-6" />
                </button>
              </>
            )}
          </div>
          <p className="min-h-12 p-3 text-center text-sm text-white/80">{photos[index].caption}</p>
        </div>
      )}
    </>
  );
}
