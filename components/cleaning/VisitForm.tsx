import { addExternalVisit } from "@/lib/external-visit-actions";
import { TRADES } from "@/lib/external-visits";

const ERRORS: Record<string, string> = {
  logement: "Choisissez le logement.",
  date: "Indiquez la date du passage.",
  societe: "Indiquez le nom de la société ou de la personne.",
  jusqua: "Pour un passage régulier, indiquez jusqu'à quelle date (après le premier passage).",
};

/** Formulaire « Nouveau passage » (société externe), page Ménage du propriétaire. */
export default function VisitForm({
  properties,
  currentId,
  back,
  error,
  defaultDate,
}: {
  properties: { id: number; name: string }[];
  currentId?: number | null;
  back: string;
  error?: string;
  defaultDate: string;
}) {
  return (
    <details id="nouveau-passage" className="card" open={Boolean(error)}>
      <summary className="cursor-pointer font-semibold">+ Nouveau passage d&apos;une société externe</summary>
      <form action={addExternalVisit} className="mt-4 grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="back" value={back} />
        {error && ERRORS[error] && (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800 sm:col-span-2">{ERRORS[error]}</p>
        )}
        {properties.length > 1 ? (
          <label className="block sm:col-span-2">
            <span className="label">Logement</span>
            <select name="propertyId" defaultValue={String(currentId ?? properties[0]?.id ?? "")} className="input">
              {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
        ) : (
          <input type="hidden" name="propertyId" value={properties[0]?.id ?? ""} />
        )}
        <label className="block">
          <span className="label">Société ou personne</span>
          <input name="company" required maxLength={120} placeholder="Ex. Piscines Dupont" className="input" />
        </label>
        <label className="block">
          <span className="label">Métier</span>
          <select name="trade" defaultValue="piscine" className="input">
            {TRADES.map((t) => <option key={t.key} value={t.key}>{t.emoji} {t.label}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="label">Date</span>
          <input type="date" name="date" required defaultValue={defaultDate} className="input" />
        </label>
        <label className="block">
          <span className="label">Heure ou créneau (facultatif)</span>
          <input name="time" maxLength={40} placeholder="Ex. 9:00, matin" className="input" />
        </label>
        <label className="block">
          <span className="label">Téléphone (facultatif)</span>
          <input name="phone" type="tel" maxLength={40} className="input" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="label">Répéter</span>
            <select name="repeat" defaultValue="non" className="input">
              <option value="non">Une seule fois</option>
              <option value="semaine">Chaque semaine</option>
              <option value="2semaines">Toutes les 2 semaines</option>
              <option value="mois">Chaque mois</option>
            </select>
          </label>
          <label className="block">
            <span className="label">Jusqu&apos;au</span>
            <input type="date" name="until" className="input" />
          </label>
        </div>
        <label className="block sm:col-span-2">
          <span className="label">Note (facultatif)</span>
          <textarea name="note" rows={2} maxLength={2000} placeholder="Ex. entretien hebdomadaire, laisser le portail ouvert" className="input" />
        </label>
        <div className="sm:col-span-2">
          <button className="btn-primary">Ajouter au planning</button>
        </div>
      </form>
    </details>
  );
}
