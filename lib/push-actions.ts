"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { sendToUsers } from "@/lib/push";

type Sub = { endpoint: string; keys: { p256dh: string; auth: string } };
type Result = { ok: true } | { ok: false; error: string };

function valid(s: Sub) {
  return (
    typeof s?.endpoint === "string" &&
    s.endpoint.startsWith("https://") &&
    s.endpoint.length < 1000 &&
    typeof s.keys?.p256dh === "string" &&
    typeof s.keys?.auth === "string" &&
    s.keys.p256dh.length < 200 &&
    s.keys.auth.length < 100
  );
}

/** Cet appareil reçoit désormais les alertes du compte connecté. */
export async function savePushSubscription(sub: Sub, device: string): Promise<Result> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Session expirée, reconnectez-vous." };
  if (!valid(sub)) return { ok: false, error: "Abonnement invalide." };
  const data = { userId: user.id, p256dh: sub.keys.p256dh, auth: sub.keys.auth, device: device.slice(0, 80) };
  await prisma.pushSubscription.upsert({ where: { endpoint: sub.endpoint }, create: { endpoint: sub.endpoint, ...data }, update: data });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function removePushSubscription(endpoint: string): Promise<Result> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Session expirée, reconnectez-vous." };
  await prisma.pushSubscription.deleteMany({ where: { endpoint, userId: user.id } });
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Alerte d'essai envoyée à tous les appareils du compte connecté. */
export async function sendTestPush(): Promise<Result> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Session expirée, reconnectez-vous." };
  const n = await sendToUsers([{ id: user.id, role: user.role }], {
    title: "Alertes activées",
    body: "Vous recevrez ici les nouveaux messages et les états des lieux à traiter.",
    url: user.role === "menage" ? "/menage" : "/proprio",
    tag: "test",
  });
  return n > 0 ? { ok: true } : { ok: false, error: "Aucune alerte n'a pu partir. Réactivez les alertes sur cet appareil." };
}
