// Langues des blocs de contenu du propriétaire (sélecteur FR / EN / NL) et champs traduisibles.
// Sans dépendance serveur : utilisable par les composants client.

export type EditLang = "fr" | "en" | "nl";
export const EDIT_LANGS: { code: EditLang; label: string; name: string }[] = [
  { code: "fr", label: "FR", name: "français" },
  { code: "en", label: "EN", name: "anglais" },
  { code: "nl", label: "NL", name: "néerlandais" },
];
export const langName = (l: EditLang) => EDIT_LANGS.find((x) => x.code === l)!.name;

export const TR_FIELDS = {
  property: ["emergencyInfo", "depositAmount", "depositTerms", "accessCode", "emailSubject", "emailBody", "reminderSubject", "reminderBody", "departureSubject", "departureBody", "reviewSubject", "reviewBody"],
  section: ["title", "body"],
  family: ["name"],
  item: ["name"],
  photo: ["caption"],
} as const;
export type TrKind = keyof typeof TR_FIELDS;

/** Traductions d'une ligne, telles que transmises aux composants client. */
export type TrValues = { en?: Record<string, string>; nl?: Record<string, string>; src?: Record<string, string> };
