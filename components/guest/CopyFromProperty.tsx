import { copyFromProperty } from "@/lib/guest/owner-actions";
import { btn, card, input } from "@/components/guest/ui";

/** Proposé quand un logement n'a encore ni infos maison ni inventaire. */
export function CopyFromProperty({
  what,
  to,
  others,
}: {
  what: "maison" | "inventaire";
  to: number;
  others: { id: number; name: string }[];
}) {
  if (others.length === 0) return null;
  return (
    <form action={copyFromProperty} className={`${card} flex flex-wrap items-center gap-2 text-sm`}>
      <input type="hidden" name="to" value={to} />
      <input type="hidden" name="what" value={what} />
      <span>Partir de {what === "maison" ? "la page d'un" : "l'inventaire d'un"} autre logement :</span>
      <select name="from" className={`${input} w-auto`}>
        {others.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <button className={btn}>Copier</button>
    </form>
  );
}
