import Link from "next/link";

// Onglets de logement (affichés seulement s'il y en a plusieurs).
export default function PropertySwitcher({
  all,
  currentId,
  href,
}: {
  all: { id: number; name: string }[];
  currentId?: number;
  href: (id: number) => string;
}) {
  if (all.length < 2) return null;
  return (
    <div className="flex flex-wrap gap-2 text-sm">
      {all.map((p) => (
        <Link
          key={p.id}
          href={href(p.id)}
          className={`rounded-md px-3 py-1.5 ${p.id === currentId ? "bg-stone-800 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50"}`}
        >
          {p.name}
        </Link>
      ))}
    </div>
  );
}
