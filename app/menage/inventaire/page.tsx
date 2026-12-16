import { connection } from "next/server";
import { getActiveInventory, groupByCategory, withItemPhotos } from "@/lib/guest/data";
import { resolveProperty } from "@/lib/properties";
import { requirePermission } from "@/lib/settings";
import PropertySwitcher from "@/app/proprio/PropertySwitcher";

export const metadata = { title: "Inventaire" };

// Inventaire en lecture seule pour l'équipe ménage.
export default async function CleanerInventoryPage({ searchParams }: PageProps<"/menage/inventaire">) {
  await connection();
  await requirePermission("inventaire");
  const { logement } = await searchParams;
  const { all, current } = await resolveProperty(typeof logement === "string" ? logement : null);
  if (!current) return <p className="text-stone-500">Aucun logement.</p>;
  const groups = groupByCategory(await getActiveInventory(current.id).then(withItemPhotos));

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">Inventaire</h1>
      <PropertySwitcher all={all} currentId={current.id} href={(id) => `/menage/inventaire?logement=${id}`} />
      {groups.length === 0 && <p className="text-stone-500">L&apos;inventaire est vide.</p>}
      {groups.map((g) => (
        <section key={g.category} className="card p-0">
          <h2 className="border-b border-stone-100 px-4 py-3 font-semibold">{g.category}</h2>
          <ul className="divide-y divide-stone-100">
            {g.items.map((it) => (
              <li key={it.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                {it.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={it.photoUrl} alt="" className="h-9 w-9 rounded-md object-cover" loading="lazy" />
                ) : (
                  <span className="h-9 w-9 rounded-md bg-stone-100" />
                )}
                <span className="flex-1">{it.name}</span>
                <span className="text-stone-500">× {it.expectedQty}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
