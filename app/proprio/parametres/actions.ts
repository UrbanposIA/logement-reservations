"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { saveCleanerPermissions } from "@/lib/settings";
import { ACCESS_LIMIT_DAYS } from "@/lib/permissions";

function days(fd: FormData, key: string) {
  const n = Math.round(Number(fd.get(key)));
  return Number.isFinite(n) ? Math.max(0, Math.min(ACCESS_LIMIT_DAYS, n)) : null;
}

/** Fenêtre d'ouverture du lien client d'un logement. */
export async function saveAccessWindow(fd: FormData) {
  await requireOwner();
  const propertyId = Math.round(Number(fd.get("propertyId")));
  const before = days(fd, "before");
  const after = days(fd, "after");
  if (!propertyId || before === null || after === null) return;
  await prisma.property.update({ where: { id: propertyId }, data: { guestDaysBefore: before, guestDaysAfter: after } });
  revalidatePath("/proprio", "layout");
  redirect(`/proprio/parametres?logement=${propertyId}&ok=lien`);
}

/** Droits des comptes ménage. */
export async function saveCleanerRights(fd: FormData) {
  await requireOwner();
  await saveCleanerPermissions(fd.getAll("perm").map(String));
  revalidatePath("/menage", "layout");
  redirect("/proprio/parametres?ok=droits");
}
