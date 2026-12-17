import "server-only";

// Anomalies : un objet signalé manquant ou abîmé devient une alerte pour le propriétaire.
// Elles sont tenues à jour automatiquement depuis les états des lieux (entrée et sortie),
// et peuvent aussi être signalées librement (problème hors inventaire) par le ménage.

import { prisma } from "@/lib/db";
import { deletePhoto } from "@/lib/storage";
import type { Phase } from "@/lib/guest/inspection";

export const ANOMALY_KIND_LABELS: Record<string, string> = {
  manquant: "Manquant",
  abime: "Abîmé",
  autre: "Autre problème",
};

type Res = { id: number; propertyId: number };

/** Après l'enregistrement d'une vérification : crée, met à jour ou retire l'alerte liée. */
export async function syncAnomaly(
  phase: Phase,
  r: Res,
  itemId: number,
  status: string,
  comment: string | null,
) {
  const existing = await prisma.anomaly.findFirst({ where: { reservationId: r.id, phase, itemId } });
  if (status === "ok") {
    // Le constat a été corrigé : l'alerte n'a plus lieu d'être (sauf si déjà traitée, on la garde).
    if (existing && existing.status === "ouverte") await prisma.anomaly.delete({ where: { id: existing.id } });
    return;
  }
  if (existing) {
    await prisma.anomaly.update({ where: { id: existing.id }, data: { kind: status, comment } });
  } else {
    await prisma.anomaly.create({
      data: { reservationId: r.id, propertyId: r.propertyId, phase, itemId, kind: status, comment },
    });
  }
}

/** Problème hors inventaire (tache, mobilier, appareil…), signalé par le ménage ou le propriétaire. */
export async function createFreeAnomaly(phase: Phase, r: Res, input: { title: string; comment?: string }) {
  const title = input.title.trim().slice(0, 120);
  if (title.length < 2) return { ok: false as const, error: "Décrivez le problème en quelques mots." };
  const a = await prisma.anomaly.create({
    data: {
      reservationId: r.id,
      propertyId: r.propertyId,
      phase,
      kind: "autre",
      title,
      comment: (input.comment ?? "").trim().slice(0, 1000) || null,
    },
  });
  return { ok: true as const, id: a.id };
}

export async function deleteFreeAnomaly(r: Res, anomalyId: number) {
  const a = await prisma.anomaly.findFirst({
    where: { id: anomalyId, reservationId: r.id, kind: "autre" },
    include: { photos: { select: { key: true } } },
  });
  if (!a) return { ok: false as const, error: "Signalement introuvable." };
  await prisma.anomaly.delete({ where: { id: a.id } });
  await Promise.all(a.photos.map((p) => deletePhoto(p.key).catch(() => {})));
  return { ok: true as const };
}

/** Anomalies ouvertes, de tous les logements ou d'un seul. */
export function countOpenAnomalies(propertyId?: number) {
  return prisma.anomaly.count({ where: { status: "ouverte", ...(propertyId ? { propertyId } : {}) } });
}
