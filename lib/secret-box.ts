import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// Chiffrement des secrets enregistrés en base (ex. clé DeepL saisie dans Paramètres).
// AES-256-GCM, clé tirée d'un secret serveur qui n'est pas dans la base :
// SETTINGS_SECRET si défini, sinon SUPABASE_SERVICE_ROLE_KEY (en local : DATABASE_URL).
// Si ce secret change, les valeurs enregistrées deviennent illisibles : il suffit de les ressaisir.

function key(): Buffer {
  const base = process.env.SETTINGS_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.DATABASE_URL || "";
  return createHash("sha256").update("settings-secret:" + base).digest();
}

export function seal(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", iv.toString("base64"), c.getAuthTag().toString("base64"), data.toString("base64")].join(":");
}

/** null si la valeur est absente ou illisible. */
export function open(sealed: string | null | undefined): string | null {
  if (!sealed) return null;
  const [v, iv, tag, data] = sealed.split(":");
  if (v !== "v1" || !iv || !tag || !data) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
    d.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([d.update(Buffer.from(data, "base64")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
