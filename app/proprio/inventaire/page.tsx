import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { groupByCategory } from "@/lib/guest/data";
import { removeItem, restoreItem, saveItem } from "@/lib/guest/owner-actions";
import { btn, btnDanger, btnGhost, card, input } from "@/components/guest/ui";


export default async function InventairePage() {
  await connection();
  await requireOwner();
  const all = await prisma.inventoryItem.findMany({
    orderBy: [{ category: "asc" }, { order: "asc" }, { id: "asc" }],
  });
  const active = groupByCategory(all.filter((i) => i.active));
  const archived = all.filter((i) => !i.active);
  const categories = active.map((g) => g.category);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Inventaire</h1>
        <p className="mt-1 text-sm text-stone-600">
          La liste que chaque client vérifie à son arrivée. {all.filter((i) => i.active).length} éléments.
        </p>
      </div>

      {active.map((g) => (
        <section key={g.category} className={card}>
          <h2 className="mb-2 font-semibold">{g.category}</h2>
          <ul className="space-y-2">
            {g.items.map((it) => (
              <li key={it.id}>
                <form action={saveItem} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={it.id} />
                  <input name="name" defaultValue={it.name} required className={`${input} min-w-0 flex-1`} />
                  <input name="category" defaultValue={it.category} list="categories" className={`${input} w-36`} />
                  <label className="flex items-center gap-1 text-sm">
                    Qté
                    <input name="expectedQty" type="number" min={1} defaultValue={it.expectedQty} className={`${input} w-16`} />
                  </label>
                  <input name="order" type="number" defaultValue={it.order} title="Ordre" className={`${input} w-16`} />
                  <button className={btnGhost}>Enregistrer</button>
                  <button formAction={removeItem} className={btnDanger}>Retirer</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <form action={saveItem} className={`${card} flex flex-wrap items-end gap-2 border-dashed`}>
        <h2 className="w-full font-medium">Ajouter un élément</h2>
        <input name="name" placeholder="ex. Assiettes plates" required className={`${input} min-w-0 flex-1`} />
        <input name="category" placeholder="Catégorie" list="categories" required className={`${input} w-40`} />
        <label className="flex items-center gap-1 text-sm">
          Qté
          <input name="expectedQty" type="number" min={1} defaultValue={1} className={`${input} w-16`} />
        </label>
        <button className={btn}>Ajouter</button>
      </form>

      <datalist id="categories">
        {categories.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      {archived.length > 0 && (
        <details className={card}>
          <summary className="cursor-pointer text-sm text-stone-600">
            {archived.length} élément(s) retiré(s), gardés pour l&apos;historique
          </summary>
          <ul className="mt-2 space-y-1 text-sm">
            {archived.map((it) => (
              <li key={it.id} className="flex items-center justify-between">
                <span>
                  {it.category} · {it.name}
                </span>
                <form action={restoreItem}>
                  <input type="hidden" name="id" value={it.id} />
                  <button className={btnGhost}>Remettre</button>
                </form>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
