import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { getHouseInfo } from "@/lib/guest/data";
import { deleteSection, saveSection } from "@/lib/guest/owner-actions";
import { btn, btnDanger, card, input } from "@/components/guest/ui";


export default async function MaisonPage() {
  await connection();
  await requireOwner();
  const sections = await getHouseInfo();
  const nextOrder = (sections.at(-1)?.order ?? 0) + 10;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Infos maison</h1>
        <p className="mt-1 text-sm text-stone-600">
          Ces sections s&apos;affichent sur la page de chaque client, dans l&apos;ordre indiqué. Une ligne qui
          commence par « - » devient une puce ; une ligne vide sépare les paragraphes.
        </p>
      </div>

      {sections.map((s) => (
        <form key={s.id} action={saveSection} className={`${card} space-y-2`}>
          <input type="hidden" name="id" value={s.id} />
          <div className="flex gap-2">
            <input name="icon" defaultValue={s.icon ?? ""} placeholder="🏊" className={`${input} w-16 text-center`} />
            <input name="title" defaultValue={s.title} required className={input} />
            <input name="order" type="number" defaultValue={s.order} title="Ordre" className={`${input} w-20`} />
          </div>
          <textarea name="body" defaultValue={s.body} rows={6} className={input} />
          <div className="flex justify-between">
            <button formAction={deleteSection} className={btnDanger}>Supprimer</button>
            <button className={btn}>Enregistrer</button>
          </div>
        </form>
      ))}

      <form action={saveSection} className={`${card} space-y-2 border-dashed`}>
        <h2 className="font-medium">Nouvelle section</h2>
        <div className="flex gap-2">
          <input name="icon" placeholder="🔑" className={`${input} w-16 text-center`} />
          <input name="title" placeholder="Titre (ex. Arrivée)" required className={input} />
          <input name="order" type="number" defaultValue={nextOrder} title="Ordre" className={`${input} w-20`} />
        </div>
        <textarea name="body" rows={4} placeholder="Contenu" className={input} />
        <div className="flex justify-end">
          <button className={btn}>Ajouter</button>
        </div>
      </form>
    </div>
  );
}
