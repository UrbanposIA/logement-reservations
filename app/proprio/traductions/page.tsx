import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { resolveProperty } from "@/lib/properties";
import { readTranslations, trState } from "@/lib/content-i18n";
import PropertySwitcher from "../PropertySwitcher";
import { saveTranslations } from "./actions";
import { AutoTranslate } from "./AutoTranslate";
import { deeplReady } from "@/lib/deepl";

export const metadata = { title: "Traductions" };

type Entry = { kind: string; id: number; field: string; label: string; fr: string; long: boolean; row: { translations: unknown } };
type Group = { title: string; href: string; entries: Entry[] };

const STATE = {
  ok: null,
  vide: null,
  manque: { text: "À traduire", cls: "bg-rose-50 text-rose-800" },
  a_revoir: { text: "Français modifié : à revoir", cls: "bg-amber-50 text-amber-800" },
};

export default async function TranslationsPage({ searchParams }: PageProps<"/proprio/traductions">) {
  await requireOwner();
  const { logement, vue, ok } = await searchParams;
  const { all, current } = await resolveProperty(typeof logement === "string" ? logement : null);
  if (!current) return <p className="text-sm text-stone-500">Aucun logement.</p>;
  const onlyMissing = vue === "a-traduire";

  const [sections, families, items, photos] = await Promise.all([
    prisma.houseInfoSection.findMany({ where: { propertyId: current.id }, orderBy: [{ order: "asc" }, { id: "asc" }] }),
    prisma.inventoryCategory.findMany({ where: { propertyId: current.id }, orderBy: [{ order: "asc" }, { id: "asc" }] }),
    prisma.inventoryItem.findMany({ where: { propertyId: current.id, active: true }, orderBy: [{ category: "asc" }, { order: "asc" }, { id: "asc" }] }),
    prisma.propertyPhoto.findMany({ where: { propertyId: current.id }, orderBy: [{ order: "asc" }, { id: "asc" }] }),
  ]);
  const familyRank = new Map(families.map((f, i) => [f.name, i]));
  items.sort((a, b) => (familyRank.get(a.category) ?? 999) - (familyRank.get(b.category) ?? 999) || a.order - b.order);

  const e = (kind: string, row: { id: number; translations: unknown }, field: string, label: string, fr: string, long = false): Entry => ({
    kind, id: row.id, field, label, fr, long, row,
  });
  const groups: Group[] = [
    {
      title: "Page client",
      href: `/proprio/parametres?logement=${current.id}`,
      entries: [
        e("property", current, "accessCode", "Code d'accès", current.accessCode, true),
        e("property", current, "emergencyInfo", "En cas d'urgence", current.emergencyInfo, true),
        e("property", current, "depositAmount", "Caution : montant", current.depositAmount),
        e("property", current, "depositTerms", "Caution : conditions", current.depositTerms, true),
      ],
    },
    {
      title: "Infos pratiques",
      href: `/proprio/maison?logement=${current.id}`,
      entries: sections.flatMap((s) => [e("section", s, "title", "Titre", s.title), e("section", s, "body", s.title, s.body, true)]),
    },
    {
      title: "Familles de l'inventaire",
      href: `/proprio/inventaire?logement=${current.id}`,
      entries: families.map((f) => e("family", f, "name", "Famille", f.name)),
    },
    {
      title: "Inventaire",
      href: `/proprio/inventaire?logement=${current.id}`,
      entries: items.map((i) => e("item", i, "name", i.category, i.name)),
    },
    {
      title: "Légendes des photos",
      href: "/proprio/logements",
      entries: photos.map((p) => e("photo", p, "caption", "Légende", p.caption)),
    },
  ];
  for (const g of groups) g.entries = g.entries.filter((x) => x.fr.trim());
  const states = groups.flatMap((g) => g.entries.map((x) => trState(x.row, x.field, x.fr)));
  const missing = states.filter((s) => s === "manque" || s === "a_revoir").length;
  const shown = groups
    .map((g) => ({ ...g, entries: onlyMissing ? g.entries.filter((x) => trState(x.row, x.field, x.fr) !== "ok") : g.entries }))
    .filter((g) => g.entries.length > 0);
  const base = `/proprio/traductions?logement=${current.id}`;
  const auto = await deeplReady();

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Traductions</h1>
        <p className="mt-1 text-sm text-stone-600">
          Vos textes en anglais et en néerlandais, montrés au client selon la langue de sa page. Un champ vide affiche le français.
          Pour modifier le français, passez par la page indiquée à côté de chaque partie.
        </p>
      </div>
      {typeof ok === "string" && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Traductions enregistrées{ok !== "0" ? ` (${ok} élément${ok === "1" ? "" : "s"} modifié${ok === "1" ? "" : "s"})` : ""}.
        </p>
      )}
      <PropertySwitcher all={all} currentId={current.id} href={(id) => `/proprio/traductions?logement=${id}`} />

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Link href={base} className={`rounded-md px-3 py-1.5 ${!onlyMissing ? "bg-stone-800 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200"}`}>Tout</Link>
        <Link href={`${base}&vue=a-traduire`} className={`rounded-md px-3 py-1.5 ${onlyMissing ? "bg-stone-800 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200"}`}>
          À traduire ou à revoir ({missing})
        </Link>
        <a href={`/apercu/${current.id}?lang=en`} target="_blank" rel="noreferrer" className="ml-auto text-teal-700 hover:underline">Aperçu en anglais ↗</a>
        <a href={`/apercu/${current.id}?lang=nl`} target="_blank" rel="noreferrer" className="text-teal-700 hover:underline">en néerlandais ↗</a>
      </div>

      {shown.length === 0 ? (
        <p className="card text-sm text-stone-600">Tout est traduit.</p>
      ) : (
        <form action={saveTranslations} className="space-y-5">
          <input type="hidden" name="propertyId" value={current.id} />
          {auto ? (
            <div className="card flex flex-wrap items-center gap-3 text-sm">
              <AutoTranslate label="Traduire automatiquement les champs vides" />
              <span className="text-stone-500">Traduction DeepL, à relire. Rien n&apos;est enregistré avant « Enregistrer ».</span>
            </div>
          ) : (
            <p className="rounded-lg bg-stone-100 px-3 py-2 text-sm text-stone-600">
              Le bouton « Traduire » apparaîtra ici une fois la clé DeepL ajoutée dans{" "}
              <Link href="/proprio/parametres#traduction" className="text-teal-700 underline">Paramètres</Link>.
            </p>
          )}
          {shown.map((g) => (
            <section key={g.title} className="card space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-semibold">{g.title}</h2>
                <Link href={g.href} className="text-sm text-teal-700 hover:underline">Modifier le français</Link>
              </div>
              <div className="divide-y divide-stone-100">
                {g.entries.map((x) => {
                  const t = readTranslations(x.row.translations);
                  const st = STATE[trState(x.row, x.field, x.fr)];
                  return (
                    <div key={`${x.kind}-${x.id}-${x.field}`} className="space-y-2 py-3 first:pt-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-medium uppercase tracking-wide text-stone-500">{x.label}</span>
                        {st && <span className={`rounded-full px-2 py-0.5 ${st.cls}`}>{st.text}</span>}
                        {auto && <AutoTranslate row={`${x.kind}-${x.id}-${x.field}`} label="Traduire" className="ml-auto" />}
                      </div>
                      <div className="grid gap-2 sm:grid-cols-3">
                        <div className="whitespace-pre-wrap rounded-lg bg-stone-50 px-3 py-2 text-sm text-stone-700">
                          <span className="mb-0.5 block text-[11px] font-semibold text-stone-400">FR</span>
                          {x.fr}
                        </div>
                        {(["en", "nl"] as const).map((l) => (
                          <label key={l} className="block">
                            <span className="sr-only">{x.label} en {l === "en" ? "anglais" : "néerlandais"}</span>
                            {x.long ? (
                              <textarea
                                name={`t|${x.kind}|${x.id}|${x.field}|${l}`}
                                data-fr={x.fr}
                                data-lang={l}
                                data-row={`${x.kind}-${x.id}-${x.field}`}
                                defaultValue={t[l]?.[x.field] ?? ""}
                                rows={Math.min(14, Math.max(2, x.fr.split("\n").length + 1))}
                                placeholder={l === "en" ? "EN" : "NL"}
                                className="input text-sm"
                              />
                            ) : (
                              <input
                                name={`t|${x.kind}|${x.id}|${x.field}|${l}`}
                                data-fr={x.fr}
                                data-lang={l}
                                data-row={`${x.kind}-${x.id}-${x.field}`}
                                defaultValue={t[l]?.[x.field] ?? ""}
                                placeholder={l === "en" ? "EN" : "NL"}
                                className="input text-sm"
                              />
                            )}
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
          <p className="text-xs text-stone-500">Dans les textes des infos pratiques, gardez telles quelles les lignes d&apos;image (« ![…](…) »).</p>
          <div className="sticky bottom-0 -mx-1 bg-stone-50/95 px-1 py-3 backdrop-blur">
            <button className="btn-primary">Enregistrer les traductions</button>
          </div>
        </form>
      )}
    </div>
  );
}
