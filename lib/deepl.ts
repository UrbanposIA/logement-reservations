import "server-only";
import { prisma } from "@/lib/db";
import { open } from "@/lib/secret-box";

// Traduction automatique avec DeepL (bouton « Traduire » de la page Traductions).
// Clé saisie dans Paramètres (chiffrée en base), sinon variable d'environnement DEEPL_API_KEY.
// Une clé gratuite se termine par « :fx ».

export type DeeplKeyInfo = { source: "app" | "env" | null; hint: string | null; unreadable: boolean };

async function storedKey() {
  const row = await prisma.appSettings.findUnique({ where: { id: 1 }, select: { deeplKey: true } });
  return { sealed: row?.deeplKey ?? null, plain: open(row?.deeplKey) };
}

export async function getDeeplKey(): Promise<string | null> {
  return (await storedKey()).plain || process.env.DEEPL_API_KEY || null;
}

/** Pour Paramètres : d'où vient la clé et ses 4 derniers caractères, jamais la clé elle-même. */
export async function deeplKeyInfo(): Promise<DeeplKeyInfo> {
  const { sealed, plain } = await storedKey();
  const k = plain || process.env.DEEPL_API_KEY || null;
  return {
    source: plain ? "app" : process.env.DEEPL_API_KEY ? "env" : null,
    hint: k ? `…${k.slice(-6)}` : null,
    unreadable: Boolean(sealed && !plain),
  };
}

export const deeplReady = async () => Boolean(await getDeeplKey());

const TARGET = { en: "EN-GB", nl: "NL" } as const;

/** Lignes d'image des infos pratiques (« ![légende](clé) ») : laissées telles quelles. */
const KEEP = /^\s*!\[[^\]]*\]\([^)]*\)\s*$/;

/** Traduit des textes français. Les lignes vides et les lignes d'image sont gardées à l'identique. */
export async function deeplTranslate(texts: string[], lang: "en" | "nl", keyOverride?: string): Promise<string[]> {
  const key = keyOverride || (await getDeeplKey());
  if (!key) throw new Error("Traduction automatique non configurée : ajoutez la clé DeepL dans Paramètres.");

  // Une requête pour toutes les lignes à traduire, puis on recolle chaque texte.
  const split = texts.map((t) => t.replace(/\r\n/g, "\n").split("\n"));
  const todo: string[] = [];
  for (const lines of split) for (const l of lines) if (l.trim() && !KEEP.test(l)) todo.push(l);
  if (todo.length === 0) return texts;

  // Variables des modèles d'e-mail ({prenom}, {logement}…) : protégées pour que DeepL ne les traduise pas.
  const vars = todo.some((t) => PLACEHOLDER.test(t));
  const sent = vars ? todo.map(protect) : todo;

  const host = key.endsWith(":fx") ? "https://api-free.deepl.com" : "https://api.deepl.com";
  const res = await fetch(`${host}/v2/translate`, {
    method: "POST",
    headers: { Authorization: `DeepL-Auth-Key ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      text: sent,
      source_lang: "FR",
      target_lang: TARGET[lang],
      preserve_formatting: true,
      ...(vars ? { tag_handling: "xml", ignore_tags: ["v"] } : {}),
    }),
    cache: "no-store",
  }).catch(() => null);
  if (!res) throw new Error("DeepL est injoignable pour le moment, réessayez.");
  if (res.status === 403) throw new Error("Clé DeepL refusée : vérifiez-la dans Paramètres.");
  if (res.status === 456) throw new Error("Quota DeepL du mois épuisé.");
  if (!res.ok) throw new Error(`DeepL a refusé la traduction (erreur ${res.status}).`);
  const data = (await res.json()) as { translations: { text: string }[] };
  if (vars) data.translations = data.translations.map((t) => ({ text: unprotect(t.text) }));

  let i = 0;
  return split.map((lines) => lines.map((l) => (l.trim() && !KEEP.test(l) ? data.translations[i++]?.text ?? l : l)).join("\n"));
}

const PLACEHOLDER = /\{[a-z_]+\}/;
const escapeXml = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const protect = (t: string) => escapeXml(t).replace(/\{([a-z_]+)\}/g, "<v>$1</v>");
const unprotect = (t: string) =>
  t.replace(/<v>\s*([a-z_]+)\s*<\/v>/g, "{$1}").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
