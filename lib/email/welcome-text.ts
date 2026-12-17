// Textes par défaut de l'e-mail d'accueil (quand le propriétaire n'a rien personnalisé) et
// variables utilisables dans le modèle. Sans dépendance serveur : utilisable dans Paramètres.

import type { Lang } from "@/lib/guest/i18n";

export const PLACEHOLDERS = [
  { key: "prenom", label: "prénom du client" },
  { key: "nom", label: "prénom et nom" },
  { key: "logement", label: "nom du logement" },
  { key: "arrivee", label: "jour d'arrivée" },
  { key: "depart", label: "jour de départ" },
  { key: "heure_arrivee", label: "heure d'arrivée" },
  { key: "heure_depart", label: "heure de départ" },
  { key: "lien", label: "lien du séjour" },
  { key: "contact", label: "nom du contact" },
  { key: "lien_avis", label: "lien pour laisser un avis" },
] as const;

export const DEFAULT_WELCOME: Record<Lang, { emailSubject: string; emailBody: string }> = {
  fr: {
    emailSubject: "Votre séjour à {logement} : votre espace est ouvert",
    emailBody:
      "Bonjour {prenom},\n\nVotre arrivée approche ! Votre espace de séjour est maintenant ouvert. Vous y trouverez les informations pratiques de la maison, l'état des lieux d'entrée à remplir à votre arrivée et un bouton pour nous poser vos questions.\n\nArrivée le {arrivee} à partir de {heure_arrivee}, départ le {depart} avant {heure_depart}.\n\nÀ très bientôt,\n{contact}",
  },
  en: {
    emailSubject: "Your stay at {logement}: your guest page is open",
    emailBody:
      "Hello {prenom},\n\nYour arrival is getting close! Your guest page is now open. You will find practical information about the house, the check-in inventory to fill in when you arrive, and a button to send us your questions.\n\nArrival on {arrivee} from {heure_arrivee}, departure on {depart} before {heure_depart}.\n\nSee you soon,\n{contact}",
  },
  nl: {
    emailSubject: "Uw verblijf in {logement}: uw verblijfspagina is open",
    emailBody:
      "Hallo {prenom},\n\nUw aankomst komt dichterbij! Uw verblijfspagina is nu open. U vindt er de praktische informatie over het huis, de plaatsbeschrijving bij aankomst om in te vullen en een knop om ons uw vragen te stellen.\n\nAankomst op {arrivee} vanaf {heure_arrivee}, vertrek op {depart} vóór {heure_depart}.\n\nTot binnenkort,\n{contact}",
  },
};

export const WELCOME_UI: Record<Lang, { button: string; fallback: string }> = {
  fr: { button: "Ouvrir mon espace séjour", fallback: "Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :" },
  en: { button: "Open my guest page", fallback: "If the button does not work, copy this link into your browser:" },
  nl: { button: "Mijn verblijfspagina openen", fallback: "Werkt de knop niet? Kopieer deze link in uw browser:" },
};
