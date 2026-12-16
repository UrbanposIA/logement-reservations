// Images dans le texte des « Infos maison » : une ligne « ![légende](maison/…) ».
// Seules les clés du dossier maison/ sont reconnues (jamais les photos d'état des lieux).

export const IMAGE_LINE = /^\s*!\[([^\]]*)\]\((maison\/[A-Za-z0-9/_.-]+)\)\s*$/;

/** Clés des images présentes dans un texte. */
export function imageKeys(body: string): string[] {
  return body
    .split(/\r?\n/)
    .map((l) => IMAGE_LINE.exec(l)?.[2])
    .filter((k): k is string => Boolean(k));
}

export const imageLine = (key: string, caption = "") => `![${caption.replace(/[\[\]\n]/g, "")}](${key})`;
