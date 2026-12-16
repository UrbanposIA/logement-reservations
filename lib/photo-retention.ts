import "server-only";
import { prisma } from "@/lib/db";
import { deletePhoto } from "@/lib/storage";
import { getAppSettings } from "@/lib/settings";

// Conservation des photos d'état des lieux (Paramètres) : les photos d'entrée, de sortie et
// des problèmes signalés sont supprimées N mois après le départ. Les signatures et le texte
// des états des lieux sont gardés.

export const RETENTION_CHOICES = [3, 6, 12, 24, 36] as const;

export function retentionCutoff(months: number, now = new Date()) {
  const d = new Date(now);
  d.setUTCMonth(d.getUTCMonth() - months);
  return d;
}

/** Nombre de photos qui seraient supprimées avec ce réglage. */
export function countExpiredPhotos(months: number) {
  return prisma.inspectionPhoto.count({ where: { reservation: { checkOut: { lt: retentionCutoff(months) } } } });
}

/** Supprime les photos trop anciennes (par lots). Renvoie le nombre supprimé. */
export async function purgeExpiredPhotos(limit = 500) {
  const { photoRetentionMonths: months } = await getAppSettings();
  if (!months) return 0;
  const rows = await prisma.inspectionPhoto.findMany({
    where: { reservation: { checkOut: { lt: retentionCutoff(months) } } },
    select: { id: true, key: true },
    take: limit,
  });
  for (const r of rows) await deletePhoto(r.key).catch(() => {});
  if (rows.length) await prisma.inspectionPhoto.deleteMany({ where: { id: { in: rows.map((r) => r.id) } } });
  return rows.length;
}
