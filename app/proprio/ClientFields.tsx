// Champs d'une fiche client, réutilisés dans le formulaire client
// et dans "nouveau client" du formulaire de réservation (avec un préfixe).
type V = Record<string, string | undefined>;

export default function ClientFields({ prefix = "", v = {}, required = true }: { prefix?: string; v?: V; required?: boolean }) {
  const f = (k: string) => v[prefix + k];
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label className="label" htmlFor={prefix + "firstName"}>Prénom</label>
        <input id={prefix + "firstName"} name={prefix + "firstName"} defaultValue={f("firstName")} className="input" autoComplete="off" />
      </div>
      <div>
        <label className="label" htmlFor={prefix + "lastName"}>Nom *</label>
        <input id={prefix + "lastName"} name={prefix + "lastName"} defaultValue={f("lastName")} className="input" required={required} autoComplete="off" />
      </div>
      <div>
        <label className="label" htmlFor={prefix + "email"}>E-mail</label>
        <input id={prefix + "email"} name={prefix + "email"} type="email" defaultValue={f("email")} className="input" autoComplete="off" />
      </div>
      <div>
        <label className="label" htmlFor={prefix + "phone"}>Téléphone</label>
        <input id={prefix + "phone"} name={prefix + "phone"} type="tel" defaultValue={f("phone")} className="input" autoComplete="off" />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor={prefix + "address"}>Adresse</label>
        <input id={prefix + "address"} name={prefix + "address"} defaultValue={f("address")} className="input" autoComplete="off" />
      </div>
      <div>
        <label className="label" htmlFor={prefix + "language"}>Langue</label>
        <select id={prefix + "language"} name={prefix + "language"} defaultValue={f("language") ?? "fr"} className="input">
          <option value="fr">Français</option>
          <option value="nl">Néerlandais</option>
          <option value="en">Anglais</option>
          <option value="de">Allemand</option>
          <option value="autre">Autre</option>
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor={prefix + "notes"}>Notes privées</label>
        <textarea id={prefix + "notes"} name={prefix + "notes"} defaultValue={f("notes")} rows={3} className="input" placeholder="Préférences, remarques… (jamais visible par le client)" />
      </div>
    </div>
  );
}
