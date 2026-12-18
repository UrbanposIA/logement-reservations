"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { memberOfCurrentOrg } from "@/lib/members";
import { requireOwner } from "@/lib/auth";
import { hasPermission } from "@/lib/settings";
import { sendToUsers } from "@/lib/push";
import { formatDayLong, todayUTC } from "@/lib/dates";

function refresh() {
  revalidatePath("/proprio/menage");
  revalidatePath("/menage/planning");
}

/** Alerte sur le téléphone de la personne à qui l'intervention vient d'être confiée. */
function alertAssignee(userId: number, taskId: number) {
  after(async () => {
    try {
      const t = await prisma.cleaningTask.findUnique({
        where: { id: taskId },
        include: { property: { select: { name: true } }, assignee: { select: { id: true, role: true } } },
      });
      if (!t?.assignee || t.assignee.id !== userId) return;
      await sendToUsers([t.assignee], {
        title: "Ménage à faire",
        body: `${t.property.name} · ${formatDayLong(t.date)}`,
        url: "/proprio/menage",
        cleanerUrl: "/menage/planning",
        tag: `menage-${t.id}`,
      });
    } catch (e) {
      console.error("push ménage:", e);
    }
  });
}

/** Propriétaire : confier l'intervention à une personne (vide = toute l'équipe). */
export async function assignCleaningTask(taskId: number, fd: FormData) {
  await requireOwner();
  const raw = Number(fd.get("assigneeId"));
  const assigneeId = raw && (await prisma.user.findFirst({ where: { id: raw, active: true, ...(await memberOfCurrentOrg()) } })) ? raw : null;
  const before = await prisma.cleaningTask.findUnique({ where: { id: taskId }, select: { assigneeId: true } });
  if (!before) return;
  await prisma.cleaningTask.update({ where: { id: taskId }, data: { assigneeId } });
  if (assigneeId && assigneeId !== before.assigneeId) alertAssignee(assigneeId, taskId);
  refresh();
}

/** Propriétaire : consigne pour l'équipe (draps en plus, lit bébé…). */
export async function saveCleaningNote(taskId: number, fd: FormData) {
  await requireOwner();
  const note = String(fd.get("note") ?? "").trim().slice(0, 2000);
  await prisma.cleaningTask.update({ where: { id: taskId }, data: { note } });
  refresh();
}

/** Ménage ou propriétaire : marquer l'intervention faite (ou revenir en arrière). */
export async function setCleaningDone(taskId: number, done: boolean) {
  const user = await hasPermission("planning");
  if (!user) return;
  const t = await prisma.cleaningTask.findUnique({ where: { id: taskId }, select: { assigneeId: true } });
  if (!t) return;
  // Un compte ménage ne touche qu'à ses interventions ou à celles de toute l'équipe.
  if (user.role !== "proprietaire" && t.assigneeId != null && t.assigneeId !== user.id) return;
  await prisma.cleaningTask.update({
    where: { id: taskId },
    data: done ? { status: "faite", doneAt: new Date(), doneById: user.id } : { status: "a_faire", doneAt: null, doneById: null },
  });
  refresh();
}

/**
 * Propriétaire : personne qui reçoit d'office les nouvelles interventions d'un logement.
 * Les interventions à venir encore confiées à toute l'équipe lui sont aussi attribuées.
 */
export async function setDefaultCleaner(propertyId: number, fd: FormData) {
  await requireOwner();
  const raw = Number(fd.get("cleanerId"));
  const cleanerId = raw && (await prisma.user.findFirst({ where: { id: raw, active: true, ...(await memberOfCurrentOrg()) } })) ? raw : null;
  await prisma.property.update({ where: { id: propertyId }, data: { cleanerId } });
  if (cleanerId) {
    const pending = await prisma.cleaningTask.findMany({
      where: { propertyId, assigneeId: null, status: "a_faire", date: { gte: todayUTC() } },
      select: { id: true },
    });
    if (pending.length) {
      await prisma.cleaningTask.updateMany({ where: { id: { in: pending.map((p) => p.id) } }, data: { assigneeId: cleanerId } });
    }
  }
  refresh();
}
