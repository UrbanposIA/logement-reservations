// Les e-mails envoyés au client : accueil (ouverture du lien), rappel la veille de l'arrivée,
// mot le jour du départ, demande d'avis le lendemain du départ. Textes par défaut FR/EN/NL,
// champs du logement qui portent le texte personnalisé. Sans dépendance serveur.

import type { Lang } from "@/lib/guest/i18n";
import { DEFAULT_WELCOME, WELCOME_UI } from "./welcome-text";

export const EMAIL_KINDS = ["bienvenue", "veille", "depart", "avis"] as const;
export type EmailKind = (typeof EMAIL_KINDS)[number];
export const isEmailKind = (v: unknown): v is EmailKind => typeof v === "string" && (EMAIL_KINDS as readonly string[]).includes(v);

type Texts = { subject: string; body: string };

export type KindDef = {
  /** Nom affiché au propriétaire. */
  label: string;
  /** Quand il part (affiché dans Paramètres et la fiche réservation). */
  when: string;
  /** Champs du logement (texte français ; EN/NL dans translations). */
  subjectField: "emailSubject" | "reminderSubject" | "departureSubject" | "reviewSubject";
  bodyField: "emailBody" | "reminderBody" | "departureBody" | "reviewBody";
  /** Case d'envoi automatique dans AppSettings. */
  flag: "emailAuto" | "emailReminder" | "emailDeparture" | "emailReview";
  /** Date d'envoi sur la réservation (une seule fois en automatique). */
  sentField: "welcomeEmailAt" | "reminderEmailAt" | "departureEmailAt" | "reviewEmailAt";
  defaults: Record<Lang, Texts>;
  /** Bouton sous le texte : lien du séjour, ou lien d'avis du logement. */
  button: "sejour" | "avis";
};

const fromWelcome = (l: Lang): Texts => ({ subject: DEFAULT_WELCOME[l].emailSubject, body: DEFAULT_WELCOME[l].emailBody });

export const KINDS: Record<EmailKind, KindDef> = {
  bienvenue: {
    label: "Accueil",
    when: "le jour où le lien du client s'ouvre",
    subjectField: "emailSubject",
    bodyField: "emailBody",
    flag: "emailAuto",
    sentField: "welcomeEmailAt",
    defaults: { fr: fromWelcome("fr"), en: fromWelcome("en"), nl: fromWelcome("nl") },
    button: "sejour",
  },
  veille: {
    label: "Rappel la veille de l'arrivée",
    when: "la veille de l'arrivée",
    subjectField: "reminderSubject",
    bodyField: "reminderBody",
    flag: "emailReminder",
    sentField: "reminderEmailAt",
    defaults: {
      fr: {
        subject: "C'est demain : votre arrivée à {logement}",
        body: "Bonjour {prenom},\n\nNous vous attendons demain, {arrivee}, à partir de {heure_arrivee}. Vous trouverez sur votre espace séjour le code d'accès, l'adresse et tout ce qu'il faut savoir pour votre arrivée.\n\nPensez à remplir l'état des lieux d'entrée en arrivant.\n\nBon voyage et à demain,\n{contact}",
      },
      en: {
        subject: "See you tomorrow at {logement}",
        body: "Hello {prenom},\n\nWe are expecting you tomorrow, {arrivee}, from {heure_arrivee}. Your guest page has the access code, the address and everything you need for your arrival.\n\nPlease remember to fill in the check-in inventory when you arrive.\n\nSafe travels and see you tomorrow,\n{contact}",
      },
      nl: {
        subject: "Morgen is het zover: uw aankomst in {logement}",
        body: "Hallo {prenom},\n\nWe verwachten u morgen, {arrivee}, vanaf {heure_arrivee}. Op uw verblijfspagina vindt u de toegangscode, het adres en alles wat u nodig hebt voor uw aankomst.\n\nVergeet niet de plaatsbeschrijving bij aankomst in te vullen.\n\nGoede reis en tot morgen,\n{contact}",
      },
    },
    button: "sejour",
  },
  depart: {
    label: "Mot le jour du départ",
    when: "le matin du jour du départ",
    subjectField: "departureSubject",
    bodyField: "departureBody",
    flag: "emailDeparture",
    sentField: "departureEmailAt",
    defaults: {
      fr: {
        subject: "Votre départ de {logement} aujourd'hui",
        body: "Bonjour {prenom},\n\nC'est déjà le jour du départ ! Merci de libérer le logement avant {heure_depart}. Les consignes de départ sont sur votre espace séjour.\n\nMerci pour votre séjour et bon retour,\n{contact}",
      },
      en: {
        subject: "Your departure from {logement} today",
        body: "Hello {prenom},\n\nIt is already departure day! Please leave the house before {heure_depart}. The check-out instructions are on your guest page.\n\nThank you for staying with us and have a safe trip home,\n{contact}",
      },
      nl: {
        subject: "Uw vertrek uit {logement} vandaag",
        body: "Hallo {prenom},\n\nHet is al vertrekdag! Gelieve de woning vóór {heure_depart} te verlaten. De instructies voor vertrek staan op uw verblijfspagina.\n\nBedankt voor uw verblijf en een goede terugreis,\n{contact}",
      },
    },
    button: "sejour",
  },
  avis: {
    label: "Demande d'avis après le séjour",
    when: "le lendemain du départ",
    subjectField: "reviewSubject",
    bodyField: "reviewBody",
    flag: "emailReview",
    sentField: "reviewEmailAt",
    defaults: {
      fr: {
        subject: "Merci pour votre séjour à {logement}",
        body: "Bonjour {prenom},\n\nMerci d'avoir séjourné à {logement}. Nous espérons que vous avez passé un excellent moment.\n\nVotre avis compte beaucoup pour nous : si vous avez deux minutes, dites-nous comment s'est passé votre séjour. Et si quelque chose peut être amélioré, répondez simplement à cet e-mail.\n\nAu plaisir de vous accueillir à nouveau,\n{contact}",
      },
      en: {
        subject: "Thank you for staying at {logement}",
        body: "Hello {prenom},\n\nThank you for staying at {logement}. We hope you had a wonderful time.\n\nYour feedback means a lot to us: if you have two minutes, let us know how your stay went. And if anything could be improved, simply reply to this email.\n\nWe hope to welcome you again,\n{contact}",
      },
      nl: {
        subject: "Bedankt voor uw verblijf in {logement}",
        body: "Hallo {prenom},\n\nBedankt voor uw verblijf in {logement}. We hopen dat u een fijne tijd hebt gehad.\n\nUw mening is erg belangrijk voor ons: hebt u twee minuten, laat ons dan weten hoe uw verblijf was. Kan er iets beter, antwoord dan gewoon op deze e-mail.\n\nWe hopen u snel opnieuw te verwelkomen,\n{contact}",
      },
    },
    button: "avis",
  },
};

export const REVIEW_UI: Record<Lang, { button: string; fallback: string }> = {
  fr: { button: "Donner mon avis", fallback: "Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :" },
  en: { button: "Leave a review", fallback: "If the button does not work, copy this link into your browser:" },
  nl: { button: "Mijn mening geven", fallback: "Werkt de knop niet? Kopieer deze link in uw browser:" },
};

export const buttonUi = (kind: EmailKind, lang: Lang) => (KINDS[kind].button === "avis" ? REVIEW_UI[lang] : WELCOME_UI[lang]);
