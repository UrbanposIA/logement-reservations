"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  addItem,
  createFamily,
  deleteFamily,
  removeItem,
  renameFamily,
  reorderFamilies,
  restoreItem,
  setFamilyItems,
  updateItem,
} from "@/lib/inventory-actions";
import { clearItemPhoto, setItemPhoto } from "@/lib/media-actions";
import { ImagePicker } from "@/components/ImagePicker";
import { Camera, X } from "lucide-react";
import { LangToggle, TranslateButton } from "@/components/translate/LangBar";
import { TrStatus, trStatus } from "@/components/translate/TrStatus";
import { langName, type EditLang, type TrValues } from "@/lib/content-lang";
import { saveTranslation } from "@/lib/translation-actions";

type Item = { id: number; name: string; tr: TrValues; expectedQty: number; photoUrl: string | null };
type Family = { id: number; name: string; tr: TrValues; items: Item[] };
type Archived = { id: number; name: string; category: string };

const fKey = (id: number) => `f-${id}`;
const iKey = (id: number) => `i-${id}`;

export default function InventoryBoard({
  propertyId,
  initialFamilies,
  archived,
  deepl,
}: {
  propertyId: number;
  initialFamilies: Family[];
  archived: Archived[];
  deepl: boolean;
}) {
  const [families, setFamilies] = useState(initialFamilies);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [active, setActive] = useState<string | null>(null);
  const dragFrom = useRef<number | null>(null);

  // Après chaque enregistrement, le serveur renvoie la liste à jour : on la reprend.
  const [synced, setSynced] = useState(initialFamilies);
  if (synced !== initialFamilies) {
    setSynced(initialFamilies);
    setFamilies(initialFamilies);
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      setError(null);
      const res = await fn();
      if (!res.ok) {
        setError(res.error ?? "Erreur");
        setFamilies(initialFamilies);
      }
    });

  const familyOfItem = (key: string, list = families) => list.find((f) => f.items.some((i) => iKey(i.id) === key));
  const familyOf = (key: string, list = families) =>
    key.startsWith("f-")
      ? list.find((f) => fKey(f.id) === key)
      : key.startsWith("drop-")
        ? list.find((f) => `drop-${f.id}` === key)
        : familyOfItem(key, list);

  function onDragStart(e: DragStartEvent) {
    const key = String(e.active.id);
    setActive(key);
    dragFrom.current = key.startsWith("i-") ? familyOfItem(key)?.id ?? null : null;
  }

  // Passage d'un élément d'une famille à une autre pendant le glissement.
  function onDragOver(e: DragOverEvent) {
    const a = String(e.active.id);
    const o = e.over ? String(e.over.id) : null;
    if (!a.startsWith("i-") || !o) return;
    setFamilies((prev) => {
      const from = familyOfItem(a, prev);
      const to = familyOf(o, prev);
      if (!from || !to || from.id === to.id) return prev;
      const item = from.items.find((i) => iKey(i.id) === a)!;
      const idx = o.startsWith("i-") ? to.items.findIndex((i) => iKey(i.id) === o) : to.items.length;
      return prev.map((f) => {
        if (f.id === from.id) return { ...f, items: f.items.filter((i) => i.id !== item.id) };
        if (f.id === to.id) {
          const items = [...f.items];
          items.splice(idx < 0 ? items.length : idx, 0, item);
          return { ...f, items };
        }
        return f;
      });
    });
  }

  function onDragEnd(e: DragEndEvent) {
    const a = String(e.active.id);
    const o = e.over ? String(e.over.id) : null;
    setActive(null);
    if (!o) return;

    if (a.startsWith("f-")) {
      const target = familyOf(o);
      if (!target || fKey(target.id) === a) return;
      const oldI = families.findIndex((f) => fKey(f.id) === a);
      const newI = families.findIndex((f) => f.id === target.id);
      const next = arrayMove(families, oldI, newI);
      setFamilies(next);
      run(() => reorderFamilies(propertyId, next.map((f) => f.id)));
      return;
    }

    const fam = familyOfItem(a);
    if (!fam) return;
    let items = fam.items;
    if (o.startsWith("i-") && o !== a && fam.items.some((i) => iKey(i.id) === o)) {
      items = arrayMove(fam.items, fam.items.findIndex((i) => iKey(i.id) === a), fam.items.findIndex((i) => iKey(i.id) === o));
      setFamilies((prev) => prev.map((f) => (f.id === fam.id ? { ...f, items } : f)));
    }
    const moved = dragFrom.current !== fam.id;
    const same = !moved && items === fam.items;
    if (same) return;
    run(() => setFamilyItems(fam.id, items.map((i) => i.id)));
  }

  /** Déplacement sans glisser (menu « Famille » d'une ligne). */
  function moveTo(item: Item, toId: number) {
    const next = families.map((f) =>
      f.id === toId ? { ...f, items: [...f.items.filter((i) => i.id !== item.id), item] } : { ...f, items: f.items.filter((i) => i.id !== item.id) },
    );
    setFamilies(next);
    const to = next.find((f) => f.id === toId)!;
    run(() => setFamilyItems(toId, to.items.map((i) => i.id)));
  }

  const activeItem = useMemo(() => {
    if (!active?.startsWith("i-")) return null;
    for (const f of families) for (const i of f.items) if (iKey(i.id) === active) return i;
    return null;
  }, [active, families]);
  const activeFamily = active?.startsWith("f-") ? families.find((f) => fKey(f.id) === active) : null;

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-600">
        Attrapez un élément par la poignée <span className="font-mono">⠿</span> pour le déplacer, dans sa famille ou vers une autre. Les
        familles se déplacent aussi par leur poignée. Les modifications sont enregistrées automatiquement.
      </p>
      {error && (
        <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <DndContext id="inventaire" sensors={sensors} collisionDetection={closestCorners} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={() => { setActive(null); setFamilies(initialFamilies); }}>
        <SortableContext items={families.map((f) => fKey(f.id))} strategy={verticalListSortingStrategy}>
          <div className="space-y-4">
            {families.map((f) => (
              <FamilyCard key={f.id} family={f} families={families} run={run} onMove={moveTo} deepl={deepl} />
            ))}
          </div>
        </SortableContext>
        <DragOverlay>
          {activeItem && (
            <div className="flex items-center gap-3 rounded-lg border border-teal-300 bg-white px-3 py-2 text-sm shadow-lg">
              <span className="font-mono text-stone-400">⠿</span>
              {activeItem.photoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={activeItem.photoUrl} alt="" className="h-8 w-8 rounded-md object-cover" />
              )}
              <span className="font-medium">{activeItem.name}</span>
              <span className="text-stone-500">× {activeItem.expectedQty}</span>
            </div>
          )}
          {activeFamily && (
            <div className="rounded-xl border border-teal-300 bg-white px-4 py-3 font-semibold shadow-lg">
              {activeFamily.name} <span className="font-normal text-stone-500">({activeFamily.items.length})</span>
            </div>
          )}
        </DragOverlay>
      </DndContext>

      <NewFamily propertyId={propertyId} run={run} />

      {archived.length > 0 && (
        <details className="card">
          <summary className="cursor-pointer text-sm text-stone-600">
            {archived.length} élément{archived.length > 1 ? "s" : ""} retiré{archived.length > 1 ? "s" : ""} (gardés pour l&apos;historique des états des lieux)
          </summary>
          <ul className="mt-3 divide-y divide-stone-100 text-sm">
            {archived.map((it) => (
              <li key={it.id} className="flex items-center justify-between gap-2 py-2">
                <span>
                  <span className="text-stone-500">{it.category} · </span>
                  {it.name}
                </span>
                <button className="btn-secondary px-3 py-1" disabled={pending} onClick={() => run(() => restoreItem(it.id))}>
                  Remettre
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

type Run = (fn: () => Promise<{ ok: boolean; error?: string }>) => void;

function FamilyCard({
  family,
  families,
  run,
  onMove,
  deepl,
}: {
  family: Family;
  families: Family[];
  run: Run;
  onMove: (i: Item, to: number) => void;
  deepl: boolean;
}) {
  const [lang, setLang] = useState<EditLang>("fr");
  const missing =
    lang === "fr"
      ? null
      : [trStatus(family.tr, lang, { name: family.name }), ...family.items.map((i) => trStatus(i.tr, lang, { name: i.name }))].find(
          (x) => x === "manque",
        ) ?? [trStatus(family.tr, lang, { name: family.name }), ...family.items.map((i) => trStatus(i.tr, lang, { name: i.name }))].find((x) => x === "a_revoir") ?? null;
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: fKey(family.id) });
  const { setNodeRef: dropRef, isOver } = useDroppable({ id: `drop-${family.id}` });
  const style = { transform: CSS.Translate.toString(transform), transition };

  return (
    <section ref={setNodeRef} style={style} className={`card p-0 ${isDragging ? "opacity-40" : ""}`}>
      <header className="flex items-center gap-2 border-b border-stone-100 px-3 py-2.5">
        <button
          {...attributes}
          {...listeners}
          className="cursor-grab touch-none rounded px-1.5 py-1 font-mono text-stone-400 hover:bg-stone-100 active:cursor-grabbing"
          aria-label={`Déplacer la famille ${family.name}`}
        >
          ⠿
        </button>
        {lang === "fr" ? (
          <InlineText
            key={family.name}
            value={family.name}
            className="min-w-0 flex-1 text-base font-semibold"
            label="Nom de la famille"
            onSave={(v) => run(() => renameFamily(family.id, v))}
          />
        ) : (
          <InlineText
            key={`${lang}-${family.tr[lang]?.name ?? ""}`}
            value={family.tr[lang]?.name ?? ""}
            placeholder={family.name}
            className="min-w-0 flex-1 text-base font-semibold"
            label={`Nom de la famille en ${langName(lang)}`}
            onSave={(v) => run(() => saveTranslation("family", family.id, lang, { name: v }))}
          />
        )}
        <TrStatus status={missing} />
        <TranslateButton targets={[{ kind: "family", id: family.id }, ...family.items.map((i) => ({ kind: "item" as const, id: i.id }))]} deepl={deepl} />
        <LangToggle value={lang} onChange={setLang} />
        <span className="hidden text-xs text-stone-500 sm:inline">{family.items.length} élément{family.items.length > 1 ? "s" : ""}</span>
        {family.items.length === 0 && (
          <button className="rounded px-2 py-1 text-xs text-red-700 hover:bg-red-50" onClick={() => run(() => deleteFamily(family.id))}>
            Supprimer
          </button>
        )}
      </header>

      <SortableContext id={fKey(family.id)} items={family.items.map((i) => iKey(i.id))} strategy={verticalListSortingStrategy}>
        <div ref={dropRef} className={`min-h-12 ${isOver ? "bg-teal-50/60" : ""}`}>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-stone-500">
              <tr>
                <th className="w-8" />
                <th className="w-12 px-1 py-1.5 font-medium">Image</th>
                <th className="px-2 py-1.5 font-medium">Élément</th>
                <th className="w-20 px-2 py-1.5 font-medium">Quantité</th>
                <th className="hidden w-44 px-2 py-1.5 font-medium sm:table-cell">Famille</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {family.items.map((it) => (
                <ItemRow key={it.id} item={it} familyId={family.id} families={families} run={run} onMove={onMove} lang={lang} />
              ))}
            </tbody>
          </table>
          {family.items.length === 0 && <p className="px-4 py-3 text-sm text-stone-400">Glissez des éléments ici, ou ajoutez-en un.</p>}
        </div>
      </SortableContext>

      {lang === "fr" ? (
        <NewItem familyId={family.id} run={run} />
      ) : (
        <p className="border-t border-stone-100 px-4 py-2.5 text-xs text-stone-500">
          Noms en {langName(lang)} montrés aux clients qui lisent leur page dans cette langue (vide : le français). Repassez en FR pour ajouter un élément.
        </p>
      )}
    </section>
  );
}

function ItemRow({
  item,
  familyId,
  families,
  run,
  onMove,
  lang,
}: {
  item: Item;
  familyId: number;
  families: Family[];
  run: Run;
  onMove: (i: Item, to: number) => void;
  lang: EditLang;
}) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: iKey(item.id) });
  const style = { transform: CSS.Translate.toString(transform), transition };
  return (
    <tr ref={setNodeRef} style={style} className={`group/row border-t border-stone-100 ${isDragging ? "opacity-30" : "bg-white"}`}>
      <td className="pl-2">
        <button
          {...attributes}
          {...listeners}
          className="cursor-grab touch-none rounded px-1.5 py-1 font-mono text-stone-400 hover:bg-stone-100 active:cursor-grabbing"
          aria-label={`Déplacer ${item.name}`}
        >
          ⠿
        </button>
      </td>
      <td className="px-1 py-1">
        <ItemThumb item={item} />
      </td>
      <td className="px-2 py-1">
        {lang === "fr" ? (
          <InlineText key={item.name} value={item.name} label="Nom de l'élément" onSave={(v) => run(() => updateItem(item.id, v, item.expectedQty))} />
        ) : (
          <InlineText
            key={`${lang}-${item.tr[lang]?.name ?? ""}`}
            value={item.tr[lang]?.name ?? ""}
            placeholder={item.name}
            label={`Nom de l'élément en ${langName(lang)}`}
            onSave={(v) => run(() => saveTranslation("item", item.id, lang, { name: v }))}
          />
        )}
      </td>
      <td className="px-2 py-1">
        <InlineNumber key={item.expectedQty} value={item.expectedQty} onSave={(n) => run(() => updateItem(item.id, item.name, n))} />
      </td>
      <td className="hidden px-2 py-1 sm:table-cell">
        <select
          value={familyId}
          onChange={(e) => onMove(item, Number(e.target.value))}
          className="w-full rounded-md border border-transparent bg-transparent px-1 py-1 text-sm text-stone-600 hover:border-stone-200 focus:border-teal-600"
          aria-label="Changer de famille"
        >
          {families.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </td>
      <td className="pr-2 text-right">
        <button
          className="rounded px-2 py-1 text-stone-400 hover:bg-red-50 hover:text-red-700"
          title="Retirer de l'inventaire"
          aria-label={`Retirer ${item.name}`}
          onClick={() => {
            if (window.confirm(`Retirer « ${item.name} » de l'inventaire ?`)) run(() => removeItem(item.id));
          }}
        >
          ✕
        </button>
      </td>
    </tr>
  );
}

/** Imagette d'un élément : cliquer pour choisir ou remplacer l'image, croix pour la retirer. */
function ItemThumb({ item }: { item: Item }) {
  const [url, setUrl] = useState(item.photoUrl);
  const [synced, setSynced] = useState(item.photoUrl);
  if (synced !== item.photoUrl) {
    setSynced(item.photoUrl);
    setUrl(item.photoUrl);
  }
  return (
    <div className="relative h-10 w-10">
      <ImagePicker
        label={url ? `Changer l'image de ${item.name}` : `Ajouter une image à ${item.name}`}
        maxSide={600}
        onUpload={async (fd) => {
          const res = await setItemPhoto(item.id, fd);
          if (res.ok) setUrl(res.url);
          return res;
        }}
        className="block h-10 w-10"
      >
        {(busy) =>
          url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={item.name} className={`h-10 w-10 rounded-lg border border-stone-200 object-cover ${busy ? "animate-pulse" : ""}`} />
          ) : (
            <span className={`flex h-10 w-10 items-center justify-center rounded-lg border border-dashed border-stone-300 text-stone-400 hover:border-teal-500 hover:text-teal-600 ${busy ? "animate-pulse" : ""}`}>
              <Camera className="h-4 w-4" />
            </span>
          )
        }
      </ImagePicker>
      {url && (
        <button
          type="button"
          aria-label={`Retirer l'image de ${item.name}`}
          onClick={async () => {
            const prev = url;
            setUrl(null);
            const res = await clearItemPhoto(item.id);
            if (!res.ok) setUrl(prev);
          }}
          className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-stone-800 text-white sm:hidden sm:group-hover/row:flex"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}

function InlineText({
  value,
  onSave,
  className = "",
  label,
  placeholder,
}: {
  value: string;
  onSave: (v: string) => void;
  className?: string;
  label: string;
  placeholder?: string;
}) {
  const [v, setV] = useState(value);
  return (
    <input
      value={v}
      placeholder={placeholder}
      aria-label={label}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v.trim() && v.trim() !== value ? onSave(v.trim()) : setV(value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        if (e.key === "Escape") { setV(value); (e.target as HTMLInputElement).blur(); }
      }}
      className={`w-full rounded-md border border-transparent bg-transparent px-2 py-1 placeholder:italic placeholder:text-stone-400 hover:border-stone-200 focus:border-teal-600 focus:bg-white focus:outline-none ${className}`}
    />
  );
}

function InlineNumber({ value, onSave }: { value: number; onSave: (n: number) => void }) {
  const [v, setV] = useState(String(value));
  return (
    <input
      type="number"
      min={1}
      max={999}
      value={v}
      aria-label="Quantité"
      onChange={(e) => setV(e.target.value)}
      onBlur={() => { const n = Number(v); if (n >= 1 && n !== value) onSave(n); else setV(String(value)); }}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      className="w-16 rounded-md border border-transparent bg-transparent px-2 py-1 hover:border-stone-200 focus:border-teal-600 focus:bg-white focus:outline-none"
    />
  );
}

function NewItem({ familyId, run }: { familyId: number; run: Run }) {
  const [name, setName] = useState("");
  const [qty, setQty] = useState("1");
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const n = name, q = Number(qty) || 1;
    setName("");
    setQty("1");
    run(() => addItem(familyId, n, q));
  };
  return (
    <form onSubmit={submit} className="flex items-center gap-2 border-t border-dashed border-stone-200 px-3 py-2">
      <span className="w-8 text-center text-stone-300">+</span>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ajouter un élément…" className="input flex-1 py-1.5" aria-label="Nouvel élément" />
      <input type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} className="input w-20 py-1.5" aria-label="Quantité" />
      <button className="btn-secondary px-3 py-1.5" disabled={!name.trim()}>Ajouter</button>
    </form>
  );
}

function NewFamily({ propertyId, run }: { propertyId: number; run: Run }) {
  const [name, setName] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        const n = name;
        setName("");
        run(() => createFamily(propertyId, n));
      }}
      className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-stone-300 bg-white/60 p-3"
    >
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nouvelle famille (ex. Salle de bain)" className="input max-w-sm flex-1" aria-label="Nouvelle famille" />
      <button className="btn-primary" disabled={!name.trim()}>+ Ajouter la famille</button>
    </form>
  );
}
