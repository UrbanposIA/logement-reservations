"use client";

import { useRef, useState, useTransition } from "react";
import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, GripVertical, ImagePlus, List, Plus, Trash2 } from "lucide-react";
import { createSection, discardSectionImages, removeSection, reorderSections, updateSection } from "@/lib/guest/owner-actions";
import { uploadSectionImage } from "@/lib/media-actions";
import { imageKeys, imageLine } from "@/lib/house-images";
import { SectionIcon } from "@/lib/icons";
import { RichText } from "@/components/guest/RichText";
import { ImagePicker } from "@/components/ImagePicker";
import IconPicker from "./IconPicker";
import { LangToggle, TranslateButton } from "@/components/translate/LangBar";
import { TrStatus, trStatus } from "@/components/translate/TrStatus";
import { langName, type EditLang, type TrValues } from "@/lib/content-lang";
import { saveTranslation, translateTexts } from "@/lib/translation-actions";

type Section = { id: number; title: string; icon: string | null; body: string; tr: TrValues };

/** Sections « Infos maison » : ordre par glisser-déposer, édition dépliable avec icône, images et aperçu. */
export default function HouseInfoBoard({
  propertyId,
  initial,
  initialImages,
  deepl,
}: {
  propertyId: number;
  initial: Section[];
  initialImages: Record<string, string>;
  deepl: boolean;
}) {
  const [sections, setSections] = useState(initial);
  const [images, setImages] = useState(initialImages);
  const [openId, setOpenId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const [synced, setSynced] = useState(initial);
  if (synced !== initial) {
    setSynced(initial);
    setSections(initial);
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const next = arrayMove(sections, sections.findIndex((s) => s.id === e.active.id), sections.findIndex((s) => s.id === e.over!.id));
    setSections(next);
    start(async () => {
      const res = await reorderSections(propertyId, next.map((s) => s.id));
      if (!res.ok) setError(res.error);
    });
  }

  function add() {
    start(async () => {
      setError(null);
      const res = await createSection(propertyId, { title: "Nouvelle section", icon: null, body: "" });
      if (!res.ok) return setError(res.error);
      setSections((l) => [...l, { id: res.id, title: "Nouvelle section", icon: null, body: "", tr: {} }]);
      setOpenId(res.id);
    });
  }

  return (
    <div className="space-y-3">
      {error && <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <DndContext id="infos-maison" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={sections.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-3">
            {sections.map((s) => (
              <SectionCard
                key={s.id}
                section={s}
                propertyId={propertyId}
                deepl={deepl}
                open={openId === s.id}
                onToggle={() => setOpenId((o) => (o === s.id ? null : s.id))}
                images={images}
                onImage={(key, url) => setImages((m) => ({ ...m, [key]: url }))}
                onSaved={(next) => setSections((l) => l.map((x) => (x.id === next.id ? next : x)))}
                onDeleted={() => setSections((l) => l.filter((x) => x.id !== s.id))}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      {<button type="button" onClick={add} disabled={pending} className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-stone-300 bg-white/60 px-4 py-3 text-sm font-medium text-stone-600 transition hover:border-teal-500 hover:text-teal-700">
        <Plus className="h-4 w-4" /> Ajouter une section
      </button>}
    </div>
  );
}

function SectionCard({
  section,
  propertyId,
  deepl,
  open,
  onToggle,
  images,
  onImage,
  onSaved,
  onDeleted,
}: {
  section: Section;
  propertyId: number;
  deepl: boolean;
  open: boolean;
  onToggle: () => void;
  images: Record<string, string>;
  onImage: (key: string, url: string) => void;
  onSaved: (s: Section) => void;
  onDeleted: () => void;
}) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: section.id });
  const [lang, setLang] = useState<EditLang>("fr");
  const [title, setTitle] = useState(section.title);
  const [icon, setIcon] = useState(section.icon);
  const [body, setBody] = useState(section.body);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | string>("idle");
  const uploaded = useRef<string[]>([]);
  const area = useRef<HTMLTextAreaElement>(null);
  // Dernière position du curseur dans le texte ; sans clic dans le texte, on ajoute à la fin.
  const caret = useRef<number | null>(null);
  const dirty = title !== section.title || icon !== section.icon || body !== section.body;

  function insertAtCursor(text: string) {
    const el = area.current;
    const pos = Math.min(caret.current ?? body.length, body.length);
    const before = body.slice(0, pos);
    const after = body.slice(pos);
    const pre = before && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
    const post = after.startsWith("\n") ? "\n" : "\n\n";
    const next = before + pre + text + post + after.replace(/^\n+/, "");
    setBody(next);
    requestAnimationFrame(() => {
      if (!el) return;
      const c = (before + pre + text + post).length;
      caret.current = c;
      el.focus();
      el.setSelectionRange(c, c);
    });
  }

  async function save() {
    setStatus("saving");
    const res = await updateSection(section.id, { title, icon, body });
    if (!res.ok) return setStatus(res.error);
    uploaded.current = [];
    const saved = { ...section, title: title.replace(/\s+/g, " ").trim() || "Sans titre", icon, body: body.replace(/\r\n/g, "\n").trim() };
    setTitle(saved.title);
    setBody(saved.body);
    onSaved(saved);
    setStatus("saved");
  }

  function cancel() {
    if (dirty && !window.confirm("Fermer sans enregistrer les modifications ?")) return;
    const unused = uploaded.current.filter((k) => !imageKeys(section.body).includes(k));
    if (unused.length) void discardSectionImages(unused);
    uploaded.current = [];
    setTitle(section.title);
    setIcon(section.icon);
    setBody(section.body);
    setStatus("idle");
    onToggle();
  }

  return (
    <section ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className={`card p-0 ${isDragging ? "z-10 opacity-60 shadow-lg" : ""}`}>
      <header className="flex items-center gap-2 px-3 py-2.5">
        <button {...attributes} {...listeners} aria-label={`Déplacer la section ${section.title}`} className="cursor-grab touch-none rounded-md p-1.5 text-stone-400 hover:bg-stone-100 active:cursor-grabbing">
          <GripVertical className="h-5 w-5" />
        </button>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-stone-50">
          <SectionIcon icon={open ? icon : section.icon} className="text-lg" />
        </span>
        <button type="button" onClick={open ? cancel : onToggle} className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left">
          <span className="flex min-w-0 items-center gap-2">
            <span className={`truncate font-medium ${lang !== "fr" && !section.tr[lang]?.title ? "italic text-stone-400" : ""}`}>
              {lang === "fr" ? section.title : section.tr[lang]?.title || section.title}
            </span>
            {lang !== "fr" && <TrStatus status={trStatus(section.tr, lang, { title: section.title, body: section.body })} />}
          </span>
          <ChevronDown className={`h-5 w-5 shrink-0 text-stone-400 transition ${open ? "rotate-180" : ""}`} />
        </button>
        <LangToggle
          value={lang}
          onChange={(l) => {
            if (open && lang === "fr" && dirty && !window.confirm("Changer de langue sans enregistrer les modifications ?")) return;
            if (lang === "fr" && dirty) {
              setTitle(section.title);
              setIcon(section.icon);
              setBody(section.body);
            }
            setLang(l);
          }}
        />
      </header>

      {open && lang !== "fr" && (
        <TranslationEditor key={lang} section={section} lang={lang} deepl={deepl} images={images} onClose={onToggle} onSaved={onSaved} />
      )}
      {open && lang === "fr" && (
        <div className="space-y-3 border-t border-stone-100 px-4 py-4">
          <div className="flex gap-2">
            <IconPicker value={icon} onChange={setIcon} />
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="input h-10" placeholder="Titre (ex. Piscine)" aria-label="Titre" />
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <ImagePicker
                  label="Insérer une image"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm text-stone-700 shadow-sm hover:border-teal-500 hover:text-teal-700"
                  onUpload={async (fd) => {
                    const res = await uploadSectionImage(propertyId, fd);
                    if (res.ok) {
                      uploaded.current.push(res.key);
                      onImage(res.key, res.url);
                      insertAtCursor(imageLine(res.key));
                    }
                    return res;
                  }}
                >
                  {(busy) => (
                    <>
                      <ImagePlus className="h-4 w-4" /> {busy ? "Envoi…" : "Insérer une image"}
                    </>
                  )}
                </ImagePicker>
                <button type="button" onClick={() => insertAtCursor("- ")} className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm text-stone-700 shadow-sm hover:border-teal-500 hover:text-teal-700">
                  <List className="h-4 w-4" /> Puce
                </button>
              </div>
              <textarea
                ref={area}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                onSelect={(e) => (caret.current = e.currentTarget.selectionEnd)}
                rows={12}
                className="input font-mono text-[13px] leading-relaxed"
                aria-label="Contenu"
                placeholder={"Texte de la section.\n\n- une ligne qui commence par « - » devient une puce\n\nUne ligne vide sépare les paragraphes."}
              />
              <p className="text-xs text-stone-500">
                Les images apparaissent sous la forme <code className="rounded bg-stone-100 px-1">![légende](…)</code> : écrivez une légende entre les crochets si vous le souhaitez, ou supprimez la ligne pour retirer l&apos;image.
              </p>
            </div>
            <div>
              <div className="mb-1 text-xs font-medium uppercase tracking-wide text-stone-400">Aperçu client</div>
              <div className="min-h-40 rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm text-stone-700">
                {body.trim() ? <RichText text={body} images={images} /> : <p className="text-stone-400">Rien à afficher pour l&apos;instant.</p>}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={async () => {
                if (!window.confirm(`Supprimer la section « ${section.title} » ?`)) return;
                const res = await removeSection(section.id);
                if (res.ok) onDeleted();
                else setStatus(res.error);
              }}
              className="btn-danger px-3 py-1.5"
            >
              <Trash2 className="h-4 w-4" /> Supprimer
            </button>
            <TranslateButton targets={[{ kind: "section", id: section.id }]} deepl={deepl} className="mr-auto" />
            <div className="flex items-center gap-2">
              {status === "saved" && !dirty && <span className="text-sm text-teal-700">Enregistré ✓</span>}
              {status !== "idle" && status !== "saving" && status !== "saved" && <span className="text-sm text-red-700">{status}</span>}
              <button type="button" onClick={cancel} className="btn-secondary px-3 py-1.5">Fermer</button>
              <button type="button" onClick={save} disabled={!dirty || status === "saving"} className="btn-primary px-4 py-1.5">
                {status === "saving" ? "Enregistrement…" : "Enregistrer"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/** Section ouverte en anglais ou néerlandais : le français en référence, la traduction modifiable. */
function TranslationEditor({
  section,
  lang,
  deepl,
  images,
  onClose,
  onSaved,
}: {
  section: Section;
  lang: "en" | "nl";
  deepl: boolean;
  images: Record<string, string>;
  onClose: () => void;
  onSaved: (s: Section) => void;
}) {
  const [title, setTitle] = useState(section.tr[lang]?.title ?? "");
  const [body, setBody] = useState(section.tr[lang]?.body ?? "");
  const [status, setStatus] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const dirty = title !== (section.tr[lang]?.title ?? "") || body !== (section.tr[lang]?.body ?? "");

  return (
    <div className="space-y-3 border-t border-stone-100 px-4 py-4">
      <p className="text-sm text-stone-600">
        Texte en {langName(lang)} montré aux clients qui lisent leur page dans cette langue. Vide : le français est affiché.
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-2">
          <div className="text-xs font-medium uppercase tracking-wide text-stone-400">Français (référence)</div>
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-sm text-stone-700">
            <p className="mb-2 font-medium">{section.title}</p>
            {section.body.trim() ? <RichText text={section.body} images={images} /> : <p className="text-stone-400">Pas de texte.</p>}
          </div>
        </div>
        <div className="space-y-2">
          <div className="text-xs font-medium uppercase tracking-wide text-stone-400">{langName(lang)}</div>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={section.title} className="input h-10" aria-label={`Titre en ${langName(lang)}`} />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={12}
            placeholder={section.body}
            className="input font-mono text-[13px] leading-relaxed"
            aria-label={`Contenu en ${langName(lang)}`}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {deepl ? (
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                setStatus(null);
                const res = await translateTexts([section.title, section.body], lang);
                if (!res.ok) return setStatus(res.error);
                setTitle(res.texts[0]);
                setBody(res.texts[1]);
                setStatus("Traduit, relisez puis enregistrez.");
              })
            }
            className="btn-secondary px-3 py-1.5"
          >
            {pending ? "Traduction…" : `Traduire en ${langName(lang)}`}
          </button>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-2">
          {status && <span className="text-sm text-stone-600">{status}</span>}
          <button type="button" onClick={onClose} className="btn-secondary px-3 py-1.5">Fermer</button>
          <button
            type="button"
            disabled={!dirty || pending}
            onClick={() =>
              start(async () => {
                const res = await saveTranslation("section", section.id, lang, { title, body });
                if (!res.ok) return setStatus(res.error);
                onSaved({ ...section, tr: { ...section.tr, [lang]: { ...section.tr[lang], title: title.trim(), body: body.trim() }, src: { ...section.tr.src, title: section.title, body: section.body } } });
                setStatus("Enregistré ✓");
              })
            }
            className="btn-primary px-4 py-1.5"
          >
            Enregistrer
          </button>
        </div>
      </div>
    </div>
  );
}
