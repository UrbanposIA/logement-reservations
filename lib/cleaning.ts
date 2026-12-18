import "server-only";
import { prisma } from "@/lib/db";
import { memberOfCurrentOrg } from "@/lib/members";
import { addDays, todayUTC } from "@/lib/dates";

// Planning du ménage : une intervention par départ (réservation non annulée), le jour du départ.
// Les tâches sont créées et tenues à jour ici, à chaque enregistrement de réservation et à
// l'ouverture des pages de planning (rattrape aussi les réservations plus anciennes).

/** Ne remonte pas plus loin que ça pour créer des tâches oubliées. */
const BACKFILL_DAYS = 14;

type ResRow = {
  id: number;
  propertyId: number;
  checkOut: Date;
  status: string;
  property: { cleanerId: number | null };
  cleaningTask: { id: number; date: Date; propertyId: number; status: string } | null;
};

const resSelect = {
  id: true,
  propertyId: true,
  checkOut: true,
  status: true,
  property: { select: { cleanerId: true } },
  cleaningTask: { select: { id: true, date: true, propertyId: true, status: true } },
} as const;

async function apply(rows: ResRow[]) {
  const create: { reservationId: number; propertyId: number; date: Date; assigneeId: number | null }[] = [];
  const ops: Promise<unknown>[] = [];
  for (const r of rows) {
    const t = r.cleaningTask;
    if (r.status === "annulee") {
      // Séjour annulé : plus de ménage à prévoir (on garde une intervention déjà faite).
      if (t && t.status !== "faite") ops.push(prisma.cleaningTask.delete({ where: { id: t.id } }).catch(() => {}));
      continue;
    }
    if (!t) {
      create.push({ reservationId: r.id, propertyId: r.propertyId, date: r.checkOut, assigneeId: r.property.cleanerId });
    } else if (t.status !== "faite" && (t.date.getTime() !== r.checkOut.getTime() || t.propertyId !== r.propertyId)) {
      // Dates ou logement changés : l'intervention suit le départ.
      ops.push(prisma.cleaningTask.update({ where: { id: t.id }, data: { date: r.checkOut, propertyId: r.propertyId } }));
    }
  }
  if (create.length) ops.push(prisma.cleaningTask.createMany({ data: create, skipDuplicates: true }));
  await Promise.all(ops);
  return create.length;
}

/** Après l'enregistrement d'une réservation. */
export async function syncCleaningTask(reservationId: number) {
  const r = await prisma.reservation.findUnique({ where: { id: reservationId }, select: resSelect });
  if (r) await apply([r]);
}

/** Toutes les réservations dont le départ est récent ou à venir. */
export async function syncCleaningTasks() {
  const rows = await prisma.reservation.findMany({
    where: { checkOut: { gte: addDays(todayUTC(), -BACKFILL_DAYS) } },
    select: resSelect,
  });
  return apply(rows);
}

export type PlanningTask = Awaited<ReturnType<typeof loadPlanning>>["tasks"][number];

/**
 * Interventions de `from` à `to` (inclus), avec la prochaine arrivée dans le même logement
 * (pour savoir avant quelle heure le ménage doit être fini).
 */
export async function loadPlanning(opts: {
  from: Date;
  to: Date;
  propertyId?: number | null;
  /** Compte ménage : ses interventions et celles confiées à toute l'équipe. */
  forUserId?: number;
  status?: "a_faire" | "faite";
  order?: "asc" | "desc";
  take?: number;
}) {
  const tasks = await prisma.cleaningTask.findMany({
    where: {
      date: { gte: opts.from, lte: opts.to },
      ...(opts.propertyId ? { propertyId: opts.propertyId } : {}),
      ...(opts.forUserId ? { OR: [{ assigneeId: opts.forUserId }, { assigneeId: null }] } : {}),
      ...(opts.status ? { status: opts.status } : {}),
      reservation: { status: { not: "annulee" } },
    },
    include: {
      property: { select: { id: true, name: true, checkInTime: true, checkOutTime: true } },
      assignee: { select: { id: true, name: true, email: true } },
      doneBy: { select: { name: true, email: true } },
      reservation: {
        select: {
          id: true,
          adults: true,
          children: true,
          ownerStay: true,
          client: { select: { lastName: true } },
          exitSubmission: { select: { id: true } },
        },
      },
    },
    orderBy: [{ date: opts.order ?? "asc" }, { propertyId: "asc" }],
    take: opts.take,
  });

  // Prochaine arrivée par intervention : une seule requête sur la période couverte.
  const nextArrivals = new Map<number, { checkIn: Date; adults: number; children: number; lastName: string }>();
  if (tasks.length) {
    const minDate = tasks.reduce((m, t) => (t.date < m ? t.date : m), tasks[0].date);
    const arrivals = await prisma.reservation.findMany({
      where: {
        propertyId: { in: [...new Set(tasks.map((t) => t.propertyId))] },
        status: { not: "annulee" },
        checkIn: { gte: minDate },
      },
      select: { propertyId: true, checkIn: true, adults: true, children: true, client: { select: { lastName: true } } },
      orderBy: { checkIn: "asc" },
    });
    for (const t of tasks) {
      const a = arrivals.find((x) => x.propertyId === t.propertyId && x.checkIn >= t.date);
      if (a) nextArrivals.set(t.id, { checkIn: a.checkIn, adults: a.adults, children: a.children, lastName: a.client.lastName });
    }
  }

  return { tasks: tasks.map((t) => ({ ...t, nextArrival: nextArrivals.get(t.id) ?? null })) };
}

/** Comptes à qui on peut confier une intervention : l'équipe ménage d'abord, puis les propriétaires. */
export async function assignableUsers() {
  const users = await prisma.user.findMany({
    where: { active: true, ...(await memberOfCurrentOrg()) },
    select: { id: true, name: true, email: true, role: true },
    orderBy: { createdAt: "asc" },
  });
  return [...users.filter((u) => u.role === "menage"), ...users.filter((u) => u.role !== "menage")];
}

export const userLabel = (u: { name: string; email: string }) => u.name || u.email;
