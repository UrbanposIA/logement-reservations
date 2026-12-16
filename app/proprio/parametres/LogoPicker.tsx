"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { ImagePicker } from "@/components/ImagePicker";
import { clearPropertyLogo, setPropertyLogo } from "@/lib/media-actions";

export function LogoPicker({ propertyId, url }: { propertyId: number; url: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border border-stone-200 bg-white">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="Logo" className="h-full w-full object-contain" />
        ) : (
          <span className="text-xs text-stone-400">Aucun</span>
        )}
      </span>
      <ImagePicker
        label="Choisir un logo"
        maxSide={512}
        className="btn-secondary"
        onUpload={async (fd) => {
          const res = await setPropertyLogo(propertyId, fd);
          if (res.ok) router.refresh();
          return res;
        }}
      >
        {(busy) => (busy ? "Envoi…" : url ? "Changer le logo" : "Ajouter un logo")}
      </ImagePicker>
      {url && (
        <button
          type="button"
          disabled={pending}
          className="text-sm text-stone-500 hover:underline"
          onClick={() =>
            start(async () => {
              await clearPropertyLogo(propertyId);
              router.refresh();
            })
          }
        >
          Retirer
        </button>
      )}
    </div>
  );
}
