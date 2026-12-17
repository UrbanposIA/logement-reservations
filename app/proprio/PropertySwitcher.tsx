import Link from "next/link";

// Onglets de logement (affichés seulement s'il y en a plusieurs).
// allHref : ajoute un onglet « Tous » (sélectionné quand currentId est vide).
// dots : pastille de couleur par logement (même repère que dans le calendrier).
export default function PropertySwitcher({
  all,
  currentId,
  href,
  allHref,
  dots,
}: {
  all: { id: number; name: string }[];
  currentId?: number | null;
  href: (id: number) => string;
  allHref?: string;
  dots?: (id: number) => string;
}) {
  if (all.length < 2) return null;
  const chip = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 ${active ? "bg-stone-800 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50"}`;
  return (
    <div className="flex flex-wrap gap-2 text-sm" role="navigation" aria-label="Logement">
      {allHref && (
        <Link href={allHref} className={chip(currentId == null)}>
          Tous les logements
        </Link>
      )}
      {all.map((p) => (
        <Link key={p.id} href={href(p.id)} className={chip(p.id === currentId)}>
          {dots && <span className={`h-2.5 w-2.5 rounded-full ${dots(p.id)}`} aria-hidden />}
          {p.name}
        </Link>
      ))}
    </div>
  );
}
