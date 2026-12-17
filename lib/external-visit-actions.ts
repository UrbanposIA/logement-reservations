"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { addDays, parseDay } from "@/lib/dates";
import { TRADES } from "@/lib/trades";

const MAX_REPEATS = 60;

function refresh() {
  revalidatePath("/proprio/menage");
  revalidatePath("/menage/planning");
  revalidatePath("/proprio");
  revalidatePath("/menage/calendrier");
}

const s = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);

/** Ajoute un passage, ou une série (chaque semaine, toutes les 2 semaines, chaque mois) jusqu'à une date. */
export async function addExternalVisit(fd: FormData) {
  await requireOwner();
  const back = s(fd, "back", 300).startsWith("/proprio/menage") ? s(fd, "back", 300) : "/proprio/menage?vue=externes";
  const fail = (code: string) => redirect(`${back}${back.includes("?") ? "&" : "?"}erreur=${code}#nouveau-passage`);
  const propertyId = Number(fd.get("propertyId"));
  if (!propertyId || !(await prisma.property.findUnique({ where: { id: propertyId } }))) fail("logement");
  const date = parseDay(s(fd, "date", 10));
  if (!date) return fail("date");
  const company = s(fd, "company", 120);
  if (!company) return fail("societe");
  const trade = TRADES.some((t) => t.key === s(fd, "trade")) ? s(fd, "trade") : "autre";
  const repeat = s(fd, "repeat");
  const until = parseDay(s(fd, "until", 10));

  const dates = [date];
  if (repeat && repeat !== "non") {
    if (!until || until <= date) return fail("jusqua");
    for (let i = 1; dates.length < MAX_REPEATS; i++) {
      const d =
        repeat === "mois"
          ? new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + i, Math.min(date.getUTCDate(), 28)))
          : addDays(date, i * (repeat === "2semaines" ? 14 : 7));
      if (d > until) break;
      dates.push(d);
    }
  }
  const seriesId = dates.length > 1 ? randomUUID() : null;
  await prisma.externalVisit.createMany({
    data: dates.map((d) => ({
      propertyId,
      date: d,
      time: s(fd, "time", 40),
      trade,
      company,
      phone: s(fd, "phone", 40),
      note: s(fd, "note", 2000),
      seriesId,
    })),
  });
  refresh();
  redirect(`${back}${back.includes("?") ? "&" : "?"}ok=${dates.length}`);
}

export async function setExternalVisitDone(id: number, done: boolean) {
  await requireOwner();
  await prisma.externalVisit.update({ where: { id }, data: { status: done ? "faite" : "prevue" } });
  refresh();
}

/** Supprime ce passage, ou celui-ci et les suivants de la même série. */
export async function deleteExternalVisit(id: number, following: boolean) {
  await requireOwner();
  const v = await prisma.externalVisit.findUnique({ where: { id } });
  if (!v) return;
  if (following && v.seriesId) {
    await prisma.externalVisit.deleteMany({ where: { seriesId: v.seriesId, date: { gte: v.date } } });
  } else {
    await prisma.externalVisit.delete({ where: { id } });
  }
  refresh();
}
