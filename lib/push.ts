import "server-only";
import { after } from "next/server";
import * as webpush from "web-push";
import { prisma } from "@/lib/db";
import { memberOfCurrentOrg } from "@/lib/members";
import { getAppSettings, getCleanerPermissions } from "@/lib/settings";

// Alertes sur le téléphone (notifications push Web), sans e-mail.
// Clés VAPID dans les variables d'environnement (Vercel) :
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, et VAPID_SUBJECT (mailto: ou https://, facultatif).
// Les alertes suivent les cases de Paramètres → Notifications, comme les badges de l'appli.

export type PushKind = "messages" | "anomalies" | "sorties";
export type PushPayload = {
  title: string;
  body: string;
  /** Page ouverte au toucher de l'alerte (propriétaire). */
  url: string;
  /** Page ouverte pour un compte ménage, si différente. */
  cleanerUrl?: string;
  tag?: string;
};

export function vapidPublicKey(): string | null {
  return process.env.VAPID_PUBLIC_KEY || null;
}

let configured = false;
function configure(): boolean {
  if (configured) return true;
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "https://logement-reservations.vercel.app", pub, priv);
  configured = true;
  return true;
}

/** Qui reçoit quoi : les propriétaires tout, le ménage seulement les messages s'il a le droit d'y répondre. */
async function recipients(kinds: PushKind[]): Promise<{ id: number; role: string }[]> {
  const s = await getAppSettings();
  const on = { messages: s.notifyMessages, anomalies: s.notifyAnomalies, sorties: s.notifyExitToClose };
  const enabled = kinds.filter((k) => on[k]);
  if (!enabled.length) return [];
  const roles = ["proprietaire"];
  if (enabled.includes("messages") && (await getCleanerPermissions()).includes("messages")) roles.push("menage");
  const users = await prisma.user.findMany({ where: { active: true, role: { in: roles }, ...(await memberOfCurrentOrg()) }, select: { id: true, role: true } });
  return users;
}

/** Envoie une alerte aux appareils donnés ; retire les abonnements expirés (404/410). */
export async function sendToUsers(users: { id: number; role: string }[], payload: PushPayload): Promise<number> {
  if (!users.length || !configure()) return 0;
  const roles = new Map(users.map((u) => [u.id, u.role]));
  const subs = await prisma.pushSubscription.findMany({ where: { userId: { in: [...roles.keys()] } } });
  const bodyFor = (role: string | undefined) => {
    const { cleanerUrl, ...p } = payload;
    return JSON.stringify(role === "menage" && cleanerUrl ? { ...p, url: cleanerUrl } : p);
  };
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          bodyFor(roles.get(s.userId)),
          { TTL: 24 * 3600, urgency: "high", timeout: 8000 },
        );
        sent++;
        await prisma.pushSubscription.update({ where: { id: s.id }, data: { lastUsedAt: new Date() } }).catch(() => {});
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) {
          await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
        } else {
          console.error("push: envoi impossible", code ?? e);
        }
      }
    }),
  );
  return sent;
}

/**
 * Alerte les bonnes personnes après la réponse (n'allonge pas l'action du client ou du ménage).
 * Avec plusieurs sujets, une seule alerte part si au moins l'un est activé. Ne lève jamais d'erreur.
 */
export function notify(kind: PushKind | PushKind[], payload: PushPayload) {
  after(async () => {
    try {
      await sendToUsers(await recipients(Array.isArray(kind) ? kind : [kind]), payload);
    } catch (e) {
      console.error("push:", e);
    }
  });
}

export const shorten = (s: string, n = 120) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
