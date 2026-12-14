import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { newToken } from "@/lib/token";

const COOKIE = "sid";
const SESSION_DAYS = 30;

export type Role = "proprietaire" | "menage";
export type SessionUser = { id: number; email: string; name: string; role: Role };

export async function createSession(userId: number) {
  const id = newToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
  await prisma.session.create({ data: { id, userId, expiresAt } });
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
  if (id) await prisma.session.deleteMany({ where: { id } });
  store.delete(COOKIE);
}

/** Utilisateur connecté (propriétaire ou ménage), ou null. */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  const id = (await cookies()).get(COOKIE)?.value;
  if (!id) return null;
  const session = await prisma.session.findUnique({ where: { id }, include: { user: true } });
  if (!session || session.expiresAt < new Date() || !session.user.active) return null;
  const u = session.user;
  return { id: u.id, email: u.email, name: u.name, role: u.role === "menage" ? "menage" : "proprietaire" };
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
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  return ok && user && user.active ? user : null;
}

export function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}
