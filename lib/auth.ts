import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import bcrypt from "bcryptjs";
import { basePrisma } from "@/lib/db";
import { currentOrgId, forgetSession, SESSION_COOKIE } from "@/lib/tenant";
import { newToken } from "@/lib/token";

const COOKIE = SESSION_COOKIE;
const SESSION_DAYS = 30;

export type Role = "proprietaire" | "menage";
export type SessionUser = { id: number; email: string; name: string; role: Role; orgId: number };

/** Premier espace du compte (null si le compte n'appartient à aucun espace). */
export async function firstOrgOf(userId: number): Promise<number | null> {
  const m = await basePrisma.membership.findFirst({ where: { userId }, orderBy: { organizationId: "asc" } });
  return m?.organizationId ?? null;
}

export async function createSession(userId: number) {
  const organizationId = await firstOrgOf(userId);
  if (organizationId === null) throw new Error("Ce compte n'appartient à aucun espace");
  const id = newToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
  await basePrisma.session.create({ data: { id, userId, organizationId, expiresAt } });
  (await cookies()).set(COOKIE, id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const store = await cookies();
  const id = store.get(COOKIE)?.value;
  if (id) {
    await basePrisma.session.deleteMany({ where: { id } });
    forgetSession(id);
  }
  store.delete(COOKIE);
}

/**
 * Utilisateur connecté (propriétaire ou ménage), ou null.
 * Il n'est connecté que dans un espace dont il est membre : sur le lien client d'un autre espace,
 * il est vu comme un simple visiteur.
 */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  const id = (await cookies()).get(COOKIE)?.value;
  if (!id) return null;
  const session = await basePrisma.session.findUnique({ where: { id }, include: { user: true } });
  if (!session || session.expiresAt < new Date() || !session.user.active) return null;
  const orgId = await currentOrgId();
  if (orgId === null) return null;
  const member = await basePrisma.membership.findUnique({
    where: { organizationId_userId: { organizationId: orgId, userId: session.userId } },
  });
  if (!member) return null;
  const u = session.user;
  return { id: u.id, email: u.email, name: u.name, role: u.role === "menage" ? "menage" : "proprietaire", orgId };
});

/** Page d'accueil selon le rôle. */
export const homeFor = (u: SessionUser) => (u.role === "menage" ? "/menage" : "/proprio");

/** Propriétaire uniquement. À appeler dans chaque page ET chaque server action propriétaire. */
export async function requireOwner(): Promise<SessionUser> {
  const user = await getUser();
  if (!user) redirect("/connexion");
  if (user.role !== "proprietaire") redirect(homeFor(user));
  return user;
}

/** Ménage ou propriétaire. Pour l'espace /menage (états des lieux de sortie). */
export async function requireCleaner(): Promise<SessionUser> {
  const user = await getUser();
  if (!user) redirect("/connexion");
  return user;
}

// --- Limitation simple des tentatives de connexion (mémoire du processus) ---
const attempts = new Map<string, { count: number; first: number }>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

export function isRateLimited(key: string): boolean {
  const a = attempts.get(key);
  if (!a) return false;
  if (Date.now() - a.first > WINDOW_MS) {
    attempts.delete(key);
    return false;
  }
  return a.count >= MAX_ATTEMPTS;
}

export function recordFailure(key: string) {
  const a = attempts.get(key);
  if (!a || Date.now() - a.first > WINDOW_MS) attempts.set(key, { count: 1, first: Date.now() });
  else a.count++;
}

export function clearFailures(key: string) {
  attempts.delete(key);
}

// Hash factice pour garder un temps de réponse constant quand l'e-mail est inconnu.
const DUMMY_HASH = bcrypt.hashSync("dummy-password-for-timing", 10);

export async function verifyCredentials(email: string, password: string) {
  // Client brut : la connexion se fait avant de connaître l'espace.
  const user = await basePrisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!ok || !user || !user.active) return null;
  return (await firstOrgOf(user.id)) === null ? null : user;
}

export function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}
