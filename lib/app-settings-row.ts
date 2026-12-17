import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

/** Ligne de réglages de l'espace en cours (une par espace), ou null. */
export function findAppSettingsRow() {
  return prisma.appSettings.findFirst();
}

/** Enregistre des réglages dans la ligne de l'espace en cours (la crée au besoin). */
export async function saveAppSettingsRow(data: Prisma.AppSettingsUpdateInput & Prisma.AppSettingsCreateInput) {
  const row = await prisma.appSettings.findFirst({ select: { id: true } });
  if (row) await prisma.appSettings.update({ where: { id: row.id }, data });
  else await prisma.appSettings.create({ data });
}
