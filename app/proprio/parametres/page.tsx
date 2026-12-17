import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { resolveProperty } from "@/lib/properties";
import { getAppSettings, getCleanerPermissions } from "@/lib/settings";
import { ACCESS_LIMIT_DAYS, CLEANER_PERMISSIONS } from "@/lib/permissions";
import { countExpiredPhotos, RETENTION_CHOICES } from "@/lib/photo-retention";
import { photoUrl } from "@/lib/storage";
import PropertySwitcher from "../PropertySwitcher";
import { LogoPicker } from "./LogoPicker";
import { Section } from "./Section";
import { PhoneSetup } from "@/components/pwa/PhoneSetup";
import { vapidPublicKey } from "@/lib/push";
import { deeplKeyInfo } from "@/lib/deepl";
import { trValues } from "@/lib/edit-lang";
import { GuestPageLang } from "./GuestPageLang";
import {
  saveDeeplKey,
  saveAccessWindow,
  saveCleanerRights,
  saveEmailSettings,
  saveEmailTemplate,
  saveGuestPage,
  saveNotifications,
  savePhotoRetention,
  sendTestEmail,
} from "./actions";
import { emailConfig } from "@/lib/email/resend";
import { DEFAULT_WELCOME, PLACEHOLDERS } from "@/lib/email/welcome-text";

export const metadata = { title: "Paramètres" };

const OK_TEXT: Record<string, string> = {
  page: "Page client enregistrée.",
  lien: "Fenêtre du lien client enregistrée.",
  droits: "Droits de l'équipe ménage enregistrés.",
  notifications: "Notifications enregistrées.",
  photos: "Conservation des photos enregistrée.",
  deepl: "Clé DeepL enregistrée.",
  "deepl-test": "La clé DeepL fonctionne.",
  "deepl-supprimee": "Clé DeepL supprimée.",
  emails: "Réglages des e-mails enregistrés.",
  "email-cle-supprimee": "Clé Resend supprimée, envoi automatique coupé.",
  "email-modele": "Modèle d'e-mail enregistré.",
  "email-essai": "E-mail d'essai envoyé.",
};

export default async function SettingsPage({ searchParams }: PageProps<"/proprio/parametres">) {
  const user = await requireOwner();
  const { logement, ok, deepl, msg, essai, email, a } = await searchParams;
  const [{ all, current }, perms, settings, cleanerCount, photoCount, devices] = await Promise.all([
    resolveProperty(typeof logement === "string" ? logement : null),
    getCleanerPermissions(),
    getAppSettings(),
    prisma.user.count({ where: { role: "menage", active: true } }),
    prisma.inspectionPhoto.count(),
    prisma.pushSubscription.count({ where: { userId: user.id } }),
  ]);
  const [deeplInfo, mailCfg] = await Promise.all([deeplKeyInfo(), emailConfig()]);
  const expired = settings.photoRetentionMonths ? await countExpiredPhotos(settings.photoRetentionMonths) : 0;
  const logoUrl = current?.logoKey ? await photoUrl(current.logoKey).catch(() => null) : null;
  const okText = typeof ok === "string" ? (ok === "email-essai" && typeof a === "string" ? `E-mail d'essai envoyé à ${a}.` : OK_TEXT[ok]) : undefined;
  // Section ouverte au chargement : celle qu'on vient d'enregistrer.
  const openKey =
        typeof deepl === "string" || typeof essai === "string" || (typeof ok === "string" && ok.startsWith("deepl"))
      ? "traduction"
      : typeof email === "string" || (typeof ok === "string" && ok.startsWith("email"))
        ? "emails"
        : ok;
  const forName = all.length > 1 && current ? ` pour ${current.name}` : "";

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Paramètres</h1>
        <p className="mt-1 text-sm text-stone-600">
          Page client, lien d&apos;accès, e-mails aux clients, équipe ménage, notifications et conservation des photos.
        </p>
      </div>
      {okText && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{okText}</p>}

      {current ? (
        <>
          <PropertySwitcher all={all} currentId={current.id} href={(id) => `/proprio/parametres?logement=${id}`} />

          <Section id="page-client" title={`Page client${forName}`} summary="Logo, langue, horaires, contact, urgence, caution" open={openKey === "page"}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <a href={`/apercu/${current.id}`} target="_blank" rel="noreferrer" className="btn-secondary px-3 py-1.5 text-sm">
                Aperçu client ↗
              </a>
            </div>
            <div>
              <p className="mt-1 text-sm text-stone-600">
                Ce que le client voit sur sa page, avec le nom du logement (modifiable dans{" "}
                <Link href="/proprio/logements" className="text-teal-700 hover:underline">Logements</Link>). Les champs vides ne sont pas
                affichés.
              </p>
            </div>
            <div>
              <span className="label">Logo</span>
              <LogoPicker propertyId={current.id} url={logoUrl} />
            </div>
            <GuestPageLang
              propertyId={current.id}
              fr={{ emergencyInfo: current.emergencyInfo, accessCode: current.accessCode, depositAmount: current.depositAmount, depositTerms: current.depositTerms }}
              tr={trValues(current.translations)}
              deepl={!!deeplInfo.source}
            >
              <form action={saveGuestPage} className="space-y-5">
                <input type="hidden" name="propertyId" value={current.id} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                  <Field label="Langue de la page" hint="Le client peut aussi changer de langue en bas de sa page.">
                    <select name="guestLanguage" defaultValue={current.guestLanguage} className="input">
                      <option value="auto">Automatique (langue de la fiche client)</option>
                      <option value="fr">Français</option>
                      <option value="en">Anglais</option>
                      <option value="nl">Néerlandais</option>
                    </select>
                  </Field>
                  </div>
                  <Field label="Arrivée à partir de">
                    <input type="time" name="checkInTime" defaultValue={current.checkInTime} className="input" />
                  </Field>
                  <Field label="Départ avant">
                    <input type="time" name="checkOutTime" defaultValue={current.checkOutTime} className="input" />
                  </Field>
                </div>

                <fieldset className="space-y-3">
                  <legend className="text-sm font-semibold text-stone-700">Contact et urgence</legend>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Field label="Nom">
                      <input name="contactName" maxLength={120} defaultValue={current.contactName} className="input" />
                    </Field>
                    <Field label="Téléphone">
                      <input type="tel" name="contactPhone" maxLength={40} defaultValue={current.contactPhone} className="input" />
                    </Field>
                    <Field label="E-mail">
                      <input type="email" name="contactEmail" maxLength={200} defaultValue={current.contactEmail} className="input" />
                    </Field>
                  </div>
                  <Field label="En cas d'urgence" hint="Ex. numéros utiles (112, médecin, plombier), compteur d'eau, disjoncteur.">
                    <textarea name="emergencyInfo" rows={3} maxLength={2000} defaultValue={current.emergencyInfo} className="input" />
                  </Field>
                </fieldset>

                <fieldset className="space-y-3">
                  <legend className="text-sm font-semibold text-stone-700">Code d&apos;accès</legend>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <Field label="Code et explication" hint="Ex. Boîte à clés à gauche de la porte, code 4821. Une réservation peut avoir son propre code.">
                        <textarea name="accessCode" rows={2} maxLength={500} defaultValue={current.accessCode} className="input" />
                      </Field>
                    </div>
                    <Field label="Montré au client" hint="Jusqu'à la fin du jour de départ.">
                      <select name="accessCodeDaysBefore" defaultValue={String(current.accessCodeDaysBefore)} className="input">
                        <option value="0">Le jour d&apos;arrivée</option>
                        <option value="1">La veille de l&apos;arrivée</option>
                        <option value="2">2 jours avant</option>
                        <option value="3">3 jours avant</option>
                        <option value="7">7 jours avant</option>
                      </select>
                    </Field>
                  </div>
                </fieldset>

                <fieldset className="space-y-3">
                  <legend className="text-sm font-semibold text-stone-700">Caution</legend>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Field label="Montant" hint="Ex. 500 €. Vide : pas de caution. Sert aussi de montant par défaut dans le suivi de chaque réservation.">
                      <input name="depositAmount" maxLength={60} defaultValue={current.depositAmount} className="input" />
                    </Field>
                    <div className="sm:col-span-2">
                      <Field label="Conditions de retenue" hint="Ce qui peut être retenu en cas d'anomalie, et quand la caution est rendue.">
                        <textarea name="depositTerms" rows={3} maxLength={4000} defaultValue={current.depositTerms} className="input" />
                      </Field>
                    </div>
                  </div>
                </fieldset>

                <div className="flex flex-wrap gap-3">
                  <button className="btn-primary">Enregistrer la page client</button>
                </div>
              </form>
            </GuestPageLang>
          </Section>

          <Section id="lien" title={`Lien du client${forName}`} summary={`Ouvert ${current.guestDaysBefore} j avant l'arrivée, jusqu'à ${current.guestDaysAfter} j après le départ`} open={openKey === "lien"}>
            <div>
              <p className="mt-1 text-sm text-stone-600">
                Période pendant laquelle le client peut ouvrir sa page. En dehors de ces dates, il voit seulement un message
                d&apos;attente. Vous, vous pouvez toujours ouvrir l&apos;aperçu depuis une réservation.
              </p>
            </div>
            <form action={saveAccessWindow} className="space-y-4">
              <input type="hidden" name="propertyId" value={current.id} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Ouverture, en jours avant l'arrivée" hint="0 = le jour de l'arrivée.">
                  <input type="number" name="before" min={0} max={ACCESS_LIMIT_DAYS} required defaultValue={current.guestDaysBefore} className="input" />
                </Field>
                <Field label="Fermeture, en jours après le départ" hint="0 = fermé à la fin du jour du départ.">
                  <input type="number" name="after" min={0} max={ACCESS_LIMIT_DAYS} required defaultValue={current.guestDaysAfter} className="input" />
                </Field>
              </div>
              <button className="btn-primary">Enregistrer</button>
            </form>
          </Section>

          <Section
            id="emails"
            title="E-mails aux clients"
            summary={
              !mailCfg.key ? "Pas encore configuré" : mailCfg.auto ? "Envoi automatique le jour où le lien s'ouvre" : "Configuré, envoi automatique coupé"
            }
            open={openKey === "emails"}
          >
            <p className="text-sm text-stone-600">
              Le jour où le lien du client s&apos;ouvre, l&apos;app lui envoie un e-mail avec son lien, dans sa langue (envoi vers 8 h).
              Une seule fois par réservation, seulement pour les réservations confirmées avec une adresse e-mail, jamais pour une
              réservation annulée ou une occupation propriétaire. Vous pouvez aussi l&apos;envoyer ou le renvoyer depuis chaque
              réservation. Les e-mails partent par{" "}
              <a href="https://resend.com" target="_blank" rel="noreferrer" className="text-teal-700 hover:underline">Resend</a>{" "}
              (gratuit jusqu&apos;à 3 000 e-mails par mois), avec votre propre adresse.
            </p>
            {email === "erreur" && typeof msg === "string" && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{msg}</p>}

            <form action={saveEmailSettings} className="space-y-4">
              <p className="text-sm">
                {mailCfg.key ? (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-800">Clé Resend enregistrée (…{mailCfg.key.slice(-4)})</span>
                ) : (
                  <span className="rounded-full bg-stone-100 px-2.5 py-1 text-stone-600">Aucune clé : aucun e-mail n&apos;est envoyé</span>
                )}
                {mailCfg.unreadable && <span className="ml-2 text-amber-800">La clé enregistrée est illisible, saisissez-la à nouveau.</span>}
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Clé API Resend" hint="Commence par re_. Enregistrée chiffrée, plus jamais affichée. Vide : garder l'actuelle.">
                  <input name="resendKey" type="password" autoComplete="off" placeholder={mailCfg.key ? "Nouvelle clé" : "re_…"} className="input font-mono text-sm" />
                </Field>
                <Field label="Expéditeur" hint="Nom et adresse d'un domaine vérifié chez Resend. Les réponses du client vont à l'e-mail de contact de la page client.">
                  <input name="emailFrom" defaultValue={mailCfg.from} maxLength={200} placeholder="Villa des Pins <sejour@mondomaine.be>" className="input" />
                </Field>
              </div>
              <Check name="emailAuto" checked={mailCfg.auto} label="Envoyer automatiquement l'e-mail le jour où le lien s'ouvre" help="À cocher une fois l'e-mail d'essai bien reçu." />
              <div className="flex flex-wrap gap-2">
                <button name="op" value="enregistrer" className="btn-primary">Enregistrer</button>
                {mailCfg.key && (
                  <button name="op" value="supprimer-cle" className="btn-secondary text-red-700">Supprimer la clé</button>
                )}
              </div>
            </form>

            <div className="space-y-3 border-t border-stone-100 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-medium">Texte de l&apos;e-mail{forName}</h3>
                <span className="flex gap-1 text-sm">
                  Aperçu :
                  {(["fr", "en", "nl"] as const).map((l) => (
                    <a key={l} href={`/proprio/parametres/apercu-email?logement=${current.id}&lang=${l}`} target="_blank" rel="noreferrer" className="text-teal-700 hover:underline">
                      {l.toUpperCase()}
                    </a>
                  ))}
                </span>
              </div>
              <p className="text-sm text-stone-500">
                Un bouton « Ouvrir mon espace séjour » avec le lien est toujours ajouté sous le texte. Variables remplacées à
                l&apos;envoi : {PLACEHOLDERS.map((p) => `{${p.key}}`).join(" ")}.
              </p>
              <GuestPageLang
                propertyId={current.id}
                fr={{ emailSubject: current.emailSubject, emailBody: current.emailBody }}
                tr={trValues(current.translations)}
                deepl={!!deeplInfo.source}
                translateAll={false}
                labels={[
                  { key: "emailSubject", label: "Objet", rows: 1 },
                  { key: "emailBody", label: "Texte", rows: 10 },
                ]}
                intro="E-mail envoyé aux clients qui lisent leur page dans cette langue. Gardez les variables entre accolades telles quelles. Vide : texte par défaut de l'app dans cette langue."
                emptyNote="Texte par défaut de l'app, déjà traduit en anglais et en néerlandais. Si vous modifiez le français, traduisez-le ensuite ici."
              >
                <form action={saveEmailTemplate} className="space-y-3">
                  <input type="hidden" name="propertyId" value={current.id} />
                  <Field label="Objet">
                    <input name="emailSubject" maxLength={250} defaultValue={current.emailSubject || DEFAULT_WELCOME.fr.emailSubject} className="input" />
                  </Field>
                  <Field label="Texte">
                    <textarea name="emailBody" rows={10} maxLength={8000} defaultValue={current.emailBody || DEFAULT_WELCOME.fr.emailBody} className="input" />
                  </Field>
                  <div className="flex flex-wrap gap-2">
                    <button name="op" value="enregistrer" className="btn-primary">Enregistrer le texte</button>
                    {(current.emailSubject || current.emailBody) && (
                      <button name="op" value="defaut" className="btn-secondary">Revenir au texte par défaut</button>
                    )}
                  </div>
                </form>
              </GuestPageLang>
            </div>

            <form action={sendTestEmail} className="flex flex-col gap-2 border-t border-stone-100 pt-4 sm:flex-row sm:items-end">
              <input type="hidden" name="propertyId" value={current.id} />
              <Field label="E-mail d'essai à">
                <input type="email" name="to" required placeholder="votre@adresse.be" className="input" />
              </Field>
              <Field label="Langue">
                <select name="lang" className="input">
                  <option value="fr">Français</option>
                  <option value="en">Anglais</option>
                  <option value="nl">Néerlandais</option>
                </select>
              </Field>
              <button className="btn-secondary whitespace-nowrap" disabled={!mailCfg.key}>Envoyer un essai</button>
            </form>
          </Section>
        </>
      ) : (
        <p className="card text-sm text-stone-500">Ajoutez d&apos;abord un logement pour régler la page client.</p>
      )}

      <Section id="droits" title="Droits de l'équipe ménage" summary={`${perms.length} droit${perms.length > 1 ? "s" : ""} sur ${CLEANER_PERMISSIONS.length}`} open={openKey === "droits"}>
        <div>
          <p className="mt-1 text-sm text-stone-600">
            Ce que les comptes ménage peuvent voir ou faire. Le réglage vaut pour tous les comptes ménage ({cleanerCount} actif
            {cleanerCount > 1 ? "s" : ""}, à gérer dans{" "}
            <Link href="/proprio/equipe" className="text-teal-700 hover:underline">Équipe</Link>). Ils ne peuvent jamais modifier les
            réservations, les clients, les infos maison ni l&apos;inventaire.
          </p>
        </div>
        <form action={saveCleanerRights} className="space-y-3">
          <ul className="space-y-2">
            {CLEANER_PERMISSIONS.map((p) => (
              <li key={p.key}>
                <Check name="perm" value={p.key} checked={perms.includes(p.key)} label={p.label} help={p.help} />
              </li>
            ))}
          </ul>
          <button className="btn-primary">Enregistrer les droits</button>
        </form>
      </Section>

      <Section id="traduction" title="Traduction automatique (DeepL)" summary={deeplInfo.source ? "Clé enregistrée" : "Aucune clé"} open={openKey === "traduction"}>
        <div>
          <p className="mt-1 text-sm text-stone-600">
            Pour les boutons « Traduire » des pages Infos maison, Inventaire et Paramètres.
            Créez une clé gratuite « API Free » sur{" "}
            <a href="https://www.deepl.com/pro-api" target="_blank" rel="noreferrer" className="text-teal-700 hover:underline">deepl.com/pro-api</a>{" "}
            (500 000 caractères par mois), puis collez-la ici. Elle est enregistrée chiffrée et n&apos;est plus jamais affichée.
          </p>
        </div>
        <p className="text-sm">
          {deeplInfo.source === "app" && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-800">Clé enregistrée ({deeplInfo.hint})</span>}
          {deeplInfo.source === "env" && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-800">Clé fournie par le serveur ({deeplInfo.hint})</span>}
          {!deeplInfo.source && <span className="rounded-full bg-stone-100 px-2.5 py-1 text-stone-600">Aucune clé : le bouton Traduire est masqué</span>}
          {deeplInfo.unreadable && <span className="ml-2 text-amber-800">La clé enregistrée est illisible, saisissez-la à nouveau.</span>}
        </p>
        {deepl === "erreur" && typeof msg === "string" && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{msg}</p>}
        {typeof essai === "string" && essai && <p className="text-sm text-stone-600">Essai : « Bienvenue dans la maison » → « {essai} »</p>}
        <form action={saveDeeplKey} className="flex flex-col gap-2 sm:flex-row">
          <input
            name="deeplKey"
            type="password"
            autoComplete="off"
            placeholder={deeplInfo.source === "app" ? "Nouvelle clé (laisser vide pour tester l'actuelle)" : "Clé API DeepL"}
            className="input font-mono text-sm"
            aria-label="Clé API DeepL"
          />
          <button name="op" value="enregistrer" className="btn-primary whitespace-nowrap">Enregistrer</button>
          <button name="op" value="tester" className="btn-secondary whitespace-nowrap">Tester</button>
          {deeplInfo.source === "app" && (
            <button name="op" value="supprimer" className="btn-secondary whitespace-nowrap text-red-700">Supprimer</button>
          )}
        </form>
      </Section>

      <Section id="notifications" title="Notifications" summary="Pastilles, encadré « À traiter », alertes sur téléphone" open={openKey === "notifications"}>
        <div>
          <p className="mt-1 text-sm text-stone-600">
            Ce qui vous est signalé : pastille rouge dans le menu, encadré « À traiter » sur le calendrier et, si
            vous les activez ci-dessous, alertes sur votre téléphone.
          </p>
        </div>
        <form action={saveNotifications} className="space-y-3">
          <ul className="space-y-2">
            <li><Check name="notifyMessages" checked={settings.notifyMessages} label="Nouveau message d'un client" /></li>
            <li><Check name="notifyAnomalies" checked={settings.notifyAnomalies} label="Anomalie signalée (entrée ou sortie)" /></li>
            <li><Check name="notifyExitToClose" checked={settings.notifyExitToClose} label="État des lieux de sortie à relire et clôturer" /></li>
          </ul>
          <button className="btn-primary">Enregistrer les notifications</button>
        </form>
        <div id="telephone" className="scroll-mt-4 space-y-3 border-t border-stone-100 pt-4">
          <div>
            <h3 className="font-medium">Alertes sur votre téléphone</h3>
            <p className="mt-1 text-sm text-stone-600">
              Une alerte pour chaque case cochée ci-dessus. À activer sur chaque téléphone. Sur iPhone, installez
              d&apos;abord l&apos;app (icône à côté de votre nom, en bas du menu). Le ménage reçoit aussi les messages
              des clients s&apos;il a le droit d&apos;y répondre.
            </p>
          </div>
          <PhoneSetup vapidKey={vapidPublicKey()} devices={devices} />
        </div>
      </Section>

      <Section id="photos" title="Conservation des photos" summary={settings.photoRetentionMonths ? `Supprimées ${settings.photoRetentionMonths < 12 ? `${settings.photoRetentionMonths} mois` : `${settings.photoRetentionMonths / 12} an${settings.photoRetentionMonths > 12 ? "s" : ""}`} après le départ` : "Gardées pour toujours"} open={openKey === "photos"}>
        <div>
          <p className="mt-1 text-sm text-stone-600">
            Photos prises pendant les états des lieux (entrée, sortie, problèmes signalés). Passé ce délai après le départ, elles sont
            supprimées chaque nuit, définitivement. Le texte des états des lieux et les signatures sont gardés. {photoCount} photo
            {photoCount > 1 ? "s" : ""} enregistrée{photoCount > 1 ? "s" : ""} aujourd&apos;hui.
          </p>
        </div>
        <form action={savePhotoRetention} className="flex flex-wrap items-end gap-3">
          <Field label="Garder les photos">
            <select name="months" defaultValue={settings.photoRetentionMonths ?? ""} className="input">
              <option value="">Toujours</option>
              {RETENTION_CHOICES.map((m) => (
                <option key={m} value={m}>
                  {m < 12 ? `${m} mois` : `${m / 12} an${m > 12 ? "s" : ""}`} après le départ
                </option>
              ))}
            </select>
          </Field>
          <button className="btn-primary">Enregistrer</button>
        </form>
        {settings.photoRetentionMonths && expired > 0 && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            {expired} photo{expired > 1 ? "s" : ""} dépasse{expired > 1 ? "nt" : ""} déjà ce délai et ser{expired > 1 ? "ont" : "a"}{" "}
            supprimée{expired > 1 ? "s" : ""} la nuit prochaine.
          </p>
        )}
      </Section>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-stone-500">{hint}</span>}
    </label>
  );
}

function Check({ name, value, checked, label, help }: { name: string; value?: string; checked: boolean; label: string; help?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg p-2 hover:bg-stone-50">
      <input type="checkbox" name={name} value={value} defaultChecked={checked} className="mt-1 h-4 w-4 accent-teal-700" />
      <span>
        <span className="block font-medium">{label}</span>
        {help && <span className="block text-sm text-stone-500">{help}</span>}
      </span>
    </label>
  );
}
