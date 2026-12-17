import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { cookies, headers } from "next/headers";
import type { PrismaClient } from "@prisma/client";

/**
 * Espace client (organisation) de la requête en cours.
 *
 * D'où il vient, dans l'ordre :
 *  1. runWithOrg(id, fn) : tâches planifiées, scripts (un espace à la fois) ;
 *  2. lien client /s/[token] : l'espace de la réservation (en-tête posé par proxy.ts) ;
 *  3. cookie de session : l'espace choisi à la connexion (ou le premier du compte).
 * Rien → null : lib/db.ts refuse alors toute requête sur une table d'espace.
 */

const store = new AsyncLocalStorage<{ orgId: number }>();

/** Exécute fn dans un espace donné (crons, scripts). */
export function runWithOrg<T>(orgId: number, fn: () => Promise<T>): Promise<T> {
  return store.run({ orgId }, fn);
}

/** En-tête posé par proxy.ts sur /s/[token] uniquement (supprimé partout ailleurs). */
export { GUEST_TOKEN_HEADER } from "@/lib/tenant-header";
import { GUEST_TOKEN_HEADER } from "@/lib/tenant-header";
export const SESSION_COOKIE = "sid";

// Petits caches mémoire : token → espace (stable), session → espace (30 s).
const tokenOrg = new Map<string, number>();
const sessionOrg = new Map<string, { orgId: number | null; at: number }>();
const SESSION_TTL_MS = 30_000;

let base: PrismaClient | null = null;
/** Client sans extension (lib/db.ts le fournit au démarrage). */
export function setBaseClient(client: PrismaClient) {
  base = client;
}

async function lookup(fn: "guest_org" | "session_org", value: string): Promise<number | null> {
  if (!base) throw new Error("Client de base non initialisé");
  const rows =
    fn === "guest_org"
      ? await base.$queryRaw<{ org: number | null }[]>`SELECT guest_org(${value}) AS org`
      : await base.$queryRaw<{ org: number | null }[]>`SELECT session_org(${value}) AS org`;
  return rows[0]?.org ?? null;
}

export async function orgForGuestToken(token: string): Promise<number | null> {
  const hit = tokenOrg.get(token);
  if (hit !== undefined) return hit;
  const org = await lookup("guest_org", token);
  if (org !== null) {
    if (tokenOrg.size > 5000) tokenOrg.clear();
    tokenOrg.set(token, org);
  }
  return org;
}

export async function orgForSession(sid: string): Promise<number | null> {
  const hit = sessionOrg.get(sid);
  if (hit && Date.now() - hit.at < SESSION_TTL_MS) return hit.orgId;
  const org = await lookup("session_org", sid);
  if (sessionOrg.size > 5000) sessionOrg.clear();
  sessionOrg.set(sid, { orgId: org, at: Date.now() });
  return org;
}

/** À appeler après déconnexion ou changement d'espace. */
export function forgetSession(sid: string) {
  sessionOrg.delete(sid);
}

/** Espace de la requête en cours, ou null. */
export async function currentOrgId(): Promise<number | null> {
  const forced = store.getStore();
  if (forced) return forced.orgId;
  let h: Headers;
  try {
    h = await headers();
  } catch {
    return null; // hors requête (script, build)
  }
  const token = h.get(GUEST_TOKEN_HEADER);
  // Token inconnu : espace 0 (aucune ligne) → la page répond « introuvable ».
  if (token) return (await orgForGuestToken(token)) ?? 0;
  const sid = (await cookies()).get(SESSION_COOKIE)?.value;
  return sid ? orgForSession(sid) : null;
}

/** Espace obligatoire (sinon erreur). */
export async function requireOrgId(): Promise<number> {
  const id = await currentOrgId();
  if (id === null) throw new Error("Aucun espace client pour cette requête");
  return id;
}
