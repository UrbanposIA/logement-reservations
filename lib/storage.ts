import "server-only";
import { createHash, createHmac, randomUUID, timingSafeEqual } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Photos des états des lieux.
// - En ligne : Supabase Storage, bucket privé (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY, bucket SUPABASE_BUCKET).
// - En local : dossier UPLOAD_DIR (./uploads par défaut), servi par /api/photos avec une URL signée.
// Dans les deux cas, une photo n'est lisible que par une URL signée qui expire au bout d'une heure.

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic" };
const URL_TTL_S = 3600;
const BUCKET = process.env.SUPABASE_BUCKET || "photos";

let supabase: SupabaseClient | null | undefined;
function sb() {
  if (supabase === undefined) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    supabase = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
  }
  return supabase;
}

const uploadDir = () => path.resolve(process.env.UPLOAD_DIR || "uploads");
// Secret de signature des URL locales (stable entre redémarrages).
const secret = () => process.env.PHOTO_URL_SECRET || createHash("sha256").update("photos:" + (process.env.DATABASE_URL ?? "")).digest("hex");

const isHeic = (type: string, name = "") => /^image\/hei[cf]$/.test(type) || /\.hei[cf]$/i.test(name);

/**
 * Convertit une photo HEIC/HEIF (format des iPhone) en JPEG.
 * Seul Safari sait afficher le HEIC : envoyée telle quelle, la photo reste invisible ailleurs.
 */
export async function heicToJpeg(bytes: Buffer): Promise<Buffer> {
  const { default: convert } = await import("heic-convert");
  const out = await convert({ buffer: bytes, format: "JPEG", quality: 0.82 });
  return Buffer.from(out as ArrayBuffer);
}

/**
 * Enregistre une photo et renvoie sa clé (à stocker en base).
 * prefix : ex. "reservations/12/entree" (lettres, chiffres, - _ /).
 */
export async function savePhoto(file: File, prefix: string): Promise<string> {
  const heic = isHeic(file.type, file.name);
  const ext = heic ? "jpg" : TYPES[file.type];
  if (!ext) throw new Error("Format non accepté (JPEG, PNG, WebP ou HEIC).");
  if (file.size > MAX_BYTES) throw new Error("Photo trop lourde (5 Mo maximum).");
  const type = heic ? "image/jpeg" : file.type;
  const safePrefix = prefix.replace(/[^a-zA-Z0-9/_-]/g, "").replace(/\/+/g, "/").replace(/^\/|\/$/g, "") || "divers";
  const key = `${safePrefix}/${randomUUID()}.${ext}`;
  let bytes: Buffer = Buffer.from(await file.arrayBuffer());
  if (heic) {
    try {
      bytes = await heicToJpeg(bytes);
    } catch {
      throw new Error("Photo HEIC illisible. Essayez de l'envoyer en JPEG.");
    }
  }

  const client = sb();
  if (client) {
    const { error } = await client.storage.from(BUCKET).upload(key, bytes, { contentType: type, upsert: false });
    if (error) throw new Error("Envoi de la photo impossible : " + error.message);
  } else {
    const dest = path.join(uploadDir(), key);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, bytes);
  }
  return key;
}

/** URL temporaire (1 h) pour afficher une photo. */
export async function photoUrl(key: string): Promise<string> {
  const client = sb();
  if (client) {
    const { data, error } = await client.storage.from(BUCKET).createSignedUrl(key, URL_TTL_S);
    if (error || !data) throw new Error("Photo introuvable.");
    return data.signedUrl;
  }
  const exp = Math.floor(Date.now() / 1000) + URL_TTL_S;
  return `/api/photos/${key}?exp=${exp}&sig=${sign(key, exp)}`;
}

/**
 * URL temporaires pour plusieurs photos en un seul appel.
 * Renvoie une table clé → URL ; une clé illisible est absente de la table.
 */
export async function photoUrls(keys: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(keys.filter(Boolean))];
  const out = new Map<string, string>();
  if (!unique.length) return out;
  const client = sb();
  if (client) {
    const { data } = await client.storage.from(BUCKET).createSignedUrls(unique, URL_TTL_S);
    for (const d of data ?? []) if (d.path && d.signedUrl && !d.error) out.set(d.path, d.signedUrl);
    return out;
  }
  for (const k of unique) out.set(k, await photoUrl(k));
  return out;
}

/** Contenu d'une photo (pour l'intégrer dans un PDF). null si illisible. */
export async function readPhoto(key: string): Promise<{ bytes: Uint8Array; type: string } | null> {
  const ext = key.split(".").pop()?.toLowerCase() ?? "";
  const type = Object.entries(TYPES).find(([, e]) => e === ext)?.[0] ?? "";
  const client = sb();
  try {
    if (client) {
      const { data, error } = await client.storage.from(BUCKET).download(key);
      if (error || !data) return null;
      return { bytes: new Uint8Array(await data.arrayBuffer()), type: data.type || type };
    }
    const { readFile } = await import("fs/promises");
    const file = path.join(/*turbopackIgnore: true*/ uploadDir(), key);
    if (!file.startsWith(uploadDir() + path.sep)) return null;
    return { bytes: new Uint8Array(await readFile(/*turbopackIgnore: true*/ file)), type };
  } catch {
    return null;
  }
}

/**
 * Réenregistre en JPEG une photo HEIC déjà stockée et renvoie sa nouvelle clé
 * (l'ancienne est supprimée). Renvoie null si la photo n'est pas HEIC ou illisible.
 */
export async function convertStoredHeic(key: string): Promise<string | null> {
  if (!isHeic("", key)) return null;
  const photo = await readPhoto(key);
  if (!photo) return null;
  const jpeg = await heicToJpeg(Buffer.from(photo.bytes)).catch(() => null);
  if (!jpeg) return null;
  const next = key.replace(/\.hei[cf]$/i, ".jpg");
  const client = sb();
  if (client) {
    const { error } = await client.storage.from(BUCKET).upload(next, jpeg, { contentType: "image/jpeg", upsert: true });
    if (error) return null;
  } else {
    const dest = path.join(/*turbopackIgnore: true*/ uploadDir(), next);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, jpeg);
  }
  await deletePhoto(key);
  return next;
}

/** Supprime une photo (ignore une photo déjà absente). */
export async function deletePhoto(key: string): Promise<void> {
  const client = sb();
  if (client) {
    await client.storage.from(BUCKET).remove([key]);
  } else {
    const { rm } = await import("fs/promises");
    await rm(path.join(uploadDir(), key), { force: true });
  }
}

// ---- URL signées locales (utilisées par app/api/photos) ----
function sign(key: string, exp: number) {
  return createHmac("sha256", secret()).update(`${key}:${exp}`).digest("base64url");
}

export function verifyLocalPhoto(key: string, exp: number, sig: string): string | null {
  if (!Number.isFinite(exp) || exp < Date.now() / 1000) return null;
  const expected = Buffer.from(sign(key, exp));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const file = path.join(uploadDir(), key);
  return file.startsWith(uploadDir() + path.sep) ? file : null;
}
