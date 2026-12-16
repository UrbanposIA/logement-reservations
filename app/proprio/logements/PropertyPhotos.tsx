"use client";

import { useState, useTransition } from "react";
import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ImagePlus, Trash2 } from "lucide-react";
import { addPropertyPhoto, deletePropertyPhoto, reorderPropertyPhotos, setPropertyPhotoCaption } from "@/lib/media-actions";
import { ImagePicker } from "@/components/ImagePicker";

type Photo = { id: number; url: string; caption: string };

/** Photos du logement : ajout multiple, légende, suppression, ordre par glisser-déposer. */
export default function PropertyPhotos({ propertyId, initial }: { propertyId: number; initial: Photo[] }) {
  const [photos, setPhotos] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const next = arrayMove(photos, photos.findIndex((p) => p.id === e.active.id), photos.findIndex((p) => p.id === e.over!.id));
    setPhotos(next);
    start(async () => {
      const res = await reorderPropertyPhotos(propertyId, next.map((p) => p.id));
      if (!res.ok) setError(res.error);
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-stone-700">Photos du logement <span className="font-normal text-stone-500">· visibles sur la page des clients</span></h3>
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={photos.map((p) => p.id)} strategy={rectSortingStrategy}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {photos.map((p, i) => (
              <Tile
                key={p.id}
                photo={p}
                first={i === 0}
                onDelete={() => {
                  if (!window.confirm("Supprimer cette photo ?")) return;
                  setPhotos((l) => l.filter((x) => x.id !== p.id));
                  start(async () => {
                    const res = await deletePropertyPhoto(p.id);
                    if (!res.ok) setError(res.error);
                  });
                }}
                onCaption={(c) => start(async () => { await setPropertyPhotoCaption(p.id, c); })}
              />
            ))}
            <ImagePicker
              multiple
              label="Ajouter des photos"
              className="flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-stone-300 text-sm text-stone-500 transition hover:border-teal-500 hover:bg-teal-50/40 hover:text-teal-700"
              onUpload={async (fd) => {
                const res = await addPropertyPhoto(propertyId, fd);
                if (res.ok) setPhotos((l) => [...l, { id: res.id, url: res.url, caption: "" }]);
                return res;
              }}
            >
              {(busy) => (
                <>
                  <ImagePlus className="h-6 w-6" />
                  {busy ? "Envoi…" : "Ajouter des photos"}
                </>
              )}
            </ImagePicker>
          </div>
        </SortableContext>
      </DndContext>
      {photos.length > 1 && <p className="text-xs text-stone-500">Faites glisser les photos pour changer leur ordre. La première sert de couverture.</p>}
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

function Tile({ photo, first, onDelete, onCaption }: { photo: Photo; first: boolean; onDelete: () => void; onCaption: (c: string) => void }) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: photo.id });
  const [caption, setCaption] = useState(photo.caption);
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className={`group relative ${isDragging ? "z-10 opacity-70" : ""}`}>
      <div {...attributes} {...listeners} className="cursor-grab touch-none overflow-hidden rounded-xl border border-stone-200 bg-stone-100 active:cursor-grabbing">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo.url} alt={caption || "Photo du logement"} className="aspect-[4/3] w-full object-cover" draggable={false} />
      </div>
      {first && <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-medium text-stone-700 shadow-sm">Couverture</span>}
      <button
        type="button"
        onClick={onDelete}
        aria-label="Supprimer la photo"
        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-stone-600 shadow-sm hover:bg-red-50 hover:text-red-700"
      >
        <Trash2 className="h-4 w-4" />
      </button>
      <input
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
        onBlur={() => caption !== photo.caption && onCaption(caption)}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        placeholder="Légende (facultatif)"
        aria-label="Légende"
        className="mt-1 w-full rounded-md border border-transparent bg-transparent px-1 py-0.5 text-xs text-stone-600 hover:border-stone-200 focus:border-teal-600 focus:bg-white focus:outline-none"
      />
    </div>
  );
}
