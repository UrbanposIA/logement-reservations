import "server-only";
import { savePhoto } from "@/lib/storage";

// Signature simple dessinée au doigt ou à la souris (pas une signature électronique qualifiée).
// Le navigateur envoie une image PNG en data URL ; on la garde dans le stockage privé.

const PREFIX = "data:image/png;base64,";
const MAX_BYTES = 400 * 1024;

/** Vérifie la signature reçue. Renvoie un message d'erreur, ou null si elle est utilisable. */
export function signatureError(dataUrl: string | null | undefined): string | null {
  if (!dataUrl || !dataUrl.startsWith(PREFIX)) return "Signez dans le cadre pour valider.";
  if (dataUrl.length > (MAX_BYTES * 4) / 3 + PREFIX.length) return "Signature trop lourde, effacez et recommencez.";
  return null;
}

/** Enregistre la signature et renvoie sa clé de stockage. */
export async function saveSignature(dataUrl: string, prefix: string): Promise<string> {
  const bytes = Buffer.from(dataUrl.slice(PREFIX.length), "base64");
  // En-tête PNG obligatoire
  if (bytes.length < 8 || bytes.readUInt32BE(0) !== 0x89504e47) throw new Error("Signature illisible.");
  const file = new File([bytes], "signature.png", { type: "image/png" });
  return savePhoto(file, prefix);
}
