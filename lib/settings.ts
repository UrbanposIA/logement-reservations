import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireCleaner, type SessionUser } from "@/lib/auth";
import { CLEANER_PERMISSIONS, type CleanerPermission } from "@/lib/permissions";

const DEFAULT_PERMISSIONS: CleanerPermission[] = ["sorties", "planning"];

/** Réglages généraux (valeurs par défaut tant que rien n'est enregistré). */
export const getAppSettings = cache(async () => {
  const row = await prisma.appSettings.findUnique({ where: { id: 1 } });
  return {
    cleanerPermissions: row?.cleanerPermissions ?? DEFAULT_PERMISSIONS,
    photoRetentionMonths: row?.photoRetentionMonths ?? null,
    notifyMessages: row?.notifyMessages ?? true,
    notifyAnomalies: row?.notifyAnomalies ?? true,
    notifyExitToClose: row?.notifyExitToClose ?? true,
  };
});

export async function updateAppSettings(data: {
  photoRetentionMonths?: number | null;
  notifyMessages?: boolean;
  notifyAnomalies?: boolean;
  notifyExitToClose?: boolean;
}) {
  await prisma.appSettings.upsert({ where: { id: 1 }, create: { id: 1, ...data }, update: data });
}

/** Droits des comptes ménage (réglage commun à toute l'équipe). */
export const getCleanerPermissions = cache(async (): Promise<CleanerPermission[]> => {
  const saved = (await getAppSettings()).cleanerPermissions;
  return CLEANER_PERMISSIONS.map((p) => p.key).filter((k) => saved.includes(k));
});

export async function saveCleanerPermissions(perms: string[]) {
  const valid = CLEANER_PERMISSIONS.map((p) => p.key).filter((k) => perms.includes(k));
  await prisma.appSettings.upsert({
    where: { id: 1 },
    create: { id: 1, cleanerPermissions: valid },
    update: { cleanerPermissions: valid },
  });
}

/** Ce que l'utilisateur connecté peut faire : tout pour un propriétaire, selon les réglages pour le ménage. */
export async function permissionsFor(user: SessionUser): Promise<CleanerPermission[]> {
  return user.role === "proprietaire" ? CLEANER_PERMISSIONS.map((p) => p.key) : getCleanerPermissions();
}

/**
 * Espace /menage : connecté, et autorisé pour cette partie (le propriétaire l'est toujours).
 * À appeler dans chaque page ET chaque server action concernée.
 */
export async function requirePermission(perm: CleanerPermission): Promise<SessionUser> {
  const user = await requireCleaner();
  if (user.role === "proprietaire") return user;
  if (!(await getCleanerPermissions()).includes(perm)) redirect("/menage");
  return user;
}

/** Variante pour les server actions : renvoie null au lieu de rediriger. */
export async function hasPermission(perm: CleanerPermission): Promise<SessionUser | null> {
  const user = await requireCleaner();
  if (user.role === "proprietaire") return user;
  return (await getCleanerPermissions()).includes(perm) ? user : null;
}
