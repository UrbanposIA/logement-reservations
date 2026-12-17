// Droits possibles des comptes ménage, réglés dans /proprio/parametres.
// Fichier sans dépendance serveur : utilisable dans le menu et les formulaires.

export const CLEANER_PERMISSIONS = [
  {
    key: "sorties",
    label: "Faire les états des lieux de sortie",
    help: "Liste des départs, vérification de l'inventaire, photos, problèmes et signature.",
    href: "/menage",
  },
  {
    key: "planning",
    label: "Voir le planning du ménage",
    help: "Ses interventions après chaque départ (et celles confiées à toute l'équipe), à marquer « faites ».",
    href: "/menage/planning",
  },
  {
    key: "calendrier",
    label: "Voir le calendrier des séjours",
    help: "Lecture seule : dates d'arrivée et de départ, nom de famille et nombre de personnes.",
    href: "/menage/calendrier",
  },
  {
    key: "maison",
    label: "Voir les infos maison",
    help: "Les mêmes sections que sur la page client (piscine, cuisine, arrivée, départ…).",
    href: "/menage/maison",
  },
  {
    key: "inventaire",
    label: "Voir l'inventaire",
    help: "Lecture seule : la liste des éléments par famille, avec les quantités attendues.",
    href: "/menage/inventaire",
  },
  {
    key: "messages",
    label: "Lire les messages des clients et y répondre",
    help: "Les réponses s'affichent chez le client comme venant du propriétaire.",
    href: "/menage/messages",
  },
] as const;

export type CleanerPermission = (typeof CLEANER_PERMISSIONS)[number]["key"];

export const ACCESS_LIMIT_DAYS = 30;
