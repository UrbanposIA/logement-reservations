"use server";

import { syncCleaningTask } from "@/lib/cleaning";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { basePrisma, prisma } from "@/lib/db";
import { memberOfCurrentOrg } from "@/lib/members";
import { requireOrgId } from "@/lib/tenant";
import { hashPassword, requireOwner } from "@/lib/auth";
import { newToken } from "@/lib/token";
import { deletePhoto } from "@/lib/storage";
import { formatDayShort, parseDay } from "@/lib/dates";
import { imageKeys } from "@/lib/house-images";
import { parseEuros } from "@/lib/money";

// `n` change à chaque réponse : sert de clé pour remonter le formulaire avec les valeurs saisies.
export type FormState = { error?: string; values?: Record<string, string>; n?: number };

const str = (fd: FormData, k: string, max = 2000) => String(fd.get(k) ?? "").trim().slice(0, max);
const int = (fd: FormData, k: string, def: number) => {
  const n = Number.parseInt(String(fd.get(k) ?? ""), 10);
  return Number.isFinite(n) && n >= 0 && n < 100 ? n : def;
};
const values = (fd: FormData) =>
  Object.fromEntries([...fd.entries()].filter(([k, v]) => !k.startsWith("$") && typeof v === "string")) as Record<string, string>;

const STATUSES = ["confirmee", "option", "annulee"];

function clientData(fd: FormData, prefix = "") {
  return {
    firstName: str(fd, prefix + "firstName", 100),
    lastName: str(fd, prefix + "lastName", 100),
    email: str(fd, prefix + "email", 200).toLowerCase(),
    phone: str(fd, prefix + "phone", 50),
    address: str(fd, prefix + "address", 500),
    language: str(fd, prefix + "language", 10) || "fr",
    notes: str(fd, prefix + "notes", 5000),
  };
}

function checkClient(c: ReturnType<typeof clientData>): string | null {
  if (!c.lastName) return "Le nom du client est obligatoire.";
  if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) return "L'adresse e-mail du client n'est pas valide.";
  return null;
}

// ---------------- Clients ----------------

export async function saveClient(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const id = Number(fd.get("id")) || null;
  const data = clientData(fd);
  const err = checkClient(data);
  if (err) return { error: err, values: values(fd), n: Date.now() };

  const client = id
    ? await prisma.client.update({ where: { id }, data })
    : await prisma.client.create({ data });
  revalidatePath("/proprio", "layout");
  redirect(`/proprio/clients/${client.id}`);
}

export async function deleteClient(id: number) {
  await requireOwner();
  const count = await prisma.reservation.count({ where: { clientId: id } });
  if (count > 0) redirect(`/proprio/clients/${id}?erreur=reservations`);
  await prisma.client.delete({ where: { id } });
  revalidatePath("/proprio", "layout");
  redirect("/proprio/clients");
}

// ---------------- Réservations ----------------

export async function saveReservation(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const fail = (error: string): FormState => ({ error, values: values(fd), n: Date.now() });

  const id = Number(fd.get("id")) || null;
  const propertyId = Number(fd.get("propertyId"));
  if (!propertyId || !(await prisma.property.findUnique({ where: { id: propertyId } }))) return fail("Choisissez le logement.");
  const checkIn = parseDay(str(fd, "checkIn", 10));
  const checkOut = parseDay(str(fd, "checkOut", 10));
  if (!checkIn || !checkOut) return fail("Indiquez les dates d'arrivée et de départ.");
  if (checkOut <= checkIn) return fail("Le départ doit être après l'arrivée.");

  const status = STATUSES.includes(str(fd, "status")) ? str(fd, "status") : "confirmee";
  const adults = int(fd, "adults", 1);
  const children = int(fd, "children", 0);
  if (adults + children < 1) return fail("Indiquez au moins une personne.");

  // Occupation propriétaire : pas de montant ni de caution.
  const ownerStay = str(fd, "ownerStay") === "1";
  const total = ownerStay ? 0 : parseEuros(str(fd, "total", 30));
  if (!ownerStay && str(fd, "total") && total == null) return fail("Le montant total n'est pas lisible (ex. 1250 ou 1250,50).");
  const deposit = ownerStay ? 0 : parseEuros(str(fd, "deposit", 30));
  if (!ownerStay && str(fd, "deposit") && deposit == null) return fail("Le montant de la caution n'est pas lisible (ex. 500).");

  // Chevauchement avec une autre réservation non annulée
  // (le jour de départ de l'une peut être le jour d'arrivée de l'autre).
  if (status !== "annulee") {
    const clash = await prisma.reservation.findFirst({
      where: {
        propertyId,
        status: { not: "annulee" },
        checkIn: { lt: checkOut },
        checkOut: { gt: checkIn },
        ...(id ? { id: { not: id } } : {}),
      },
      include: { client: true },
    });
    if (clash) {
      const who = [clash.client.firstName, clash.client.lastName].filter(Boolean).join(" ");
      return fail(
        `Ces dates chevauchent la réservation de ${who} (${formatDayShort(clash.checkIn)} → ${formatDayShort(clash.checkOut)}).`,
      );
    }
  }

  // Client : existant ou nouveau
  let clientId: number;
  if (str(fd, "clientMode") === "nouveau") {
    const c = clientData(fd, "client_");
    const err = checkClient(c);
    if (err) return fail(err);
    clientId = (await prisma.client.create({ data: c })).id;
  } else {
    clientId = Number(fd.get("clientId"));
    if (!clientId || !(await prisma.client.findUnique({ where: { id: clientId } }))) {
      return fail("Choisissez un client, ou créez-en un nouveau.");
    }
  }

  const data = {
    propertyId,
    clientId,
    checkIn,
    checkOut,
    adults,
    children,
    status,
    ownerStay,
    price: ownerStay ? "" : str(fd, "price", 200),
    totalCents: total,
    depositCents: deposit,
    accessCode: str(fd, "accessCode", 500),
    notes: str(fd, "notes", 5000),
  };
  const r = id
    ? await prisma.reservation.update({ where: { id }, data })
    : await prisma.reservation.create({ data: { ...data, accessToken: newToken() } });
  // Planning du ménage : intervention créée (ou déplacée, ou retirée si annulée) avec le départ.
  await syncCleaningTask(r.id).catch((e) => console.error("ménage:", e));

  revalidatePath("/proprio", "layout");
  redirect(`/proprio/reservations/${r.id}`);
}

export async function deleteReservation(id: number) {
  await requireOwner();
  // Les photos des états des lieux sont aussi effacées du stockage.
  const [photos, entry, exit] = await Promise.all([
    prisma.inspectionPhoto.findMany({ where: { reservationId: id }, select: { key: true } }),
    prisma.inventorySubmission.findUnique({ where: { reservationId: id }, select: { signatureKey: true } }),
    prisma.exitSubmission.findUnique({ where: { reservationId: id }, select: { signatureKey: true, ownerSignatureKey: true } }),
  ]);
  const keys = [...photos.map((p) => p.key), entry?.signatureKey, exit?.signatureKey, exit?.ownerSignatureKey].filter(
    (k): k is string => Boolean(k),
  );
  await prisma.reservation.delete({ where: { id } });
  await Promise.all(keys.map((k) => deletePhoto(k).catch(() => {})));
  revalidatePath("/proprio", "layout");
  redirect("/proprio");
}

/** Invalide l'ancien lien client et en crée un nouveau. */
export async function regenerateAccessToken(id: number) {
  await requireOwner();
  await prisma.reservation.update({ where: { id }, data: { accessToken: newToken() } });
  revalidatePath(`/proprio/reservations/${id}`);
  redirect(`/proprio/reservations/${id}?lien=nouveau`);
}

// ---------------- Logements ----------------

export async function saveProperty(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const id = Number(fd.get("id")) || null;
  const data = { name: str(fd, "name", 100), address: str(fd, "address", 300) };
  if (!data.name) return { error: "Donnez un nom au logement.", values: values(fd), n: Date.now() };
  if (id) await prisma.property.update({ where: { id }, data });
  else await prisma.property.create({ data });
  revalidatePath("/proprio", "layout");
  redirect("/proprio/logements");
}

/**
 * Supprime un logement avec ses infos maison, son inventaire et ses photos.
 * Refusé tant qu'il a des réservations : on ne perd jamais une réservation en silence.
 */
export async function deleteProperty(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const id = Number(fd.get("id"));
  const fail = (error: string): FormState => ({ error, n: Date.now() });
  const property = await prisma.property.findUnique({
    where: { id },
    include: {
      _count: { select: { reservations: true } },
      photos: { select: { key: true } },
      inventoryItems: { select: { photoKey: true } },
      houseInfoSections: { select: { body: true } },
    },
  });
  if (!property) return fail("Ce logement n'existe plus.");
  const n = property._count.reservations;
  if (n > 0)
    return fail(
      `Impossible : ce logement a encore ${n} réservation${n > 1 ? "s" : ""}. Supprimez-les d'abord (ou changez-les de logement).`,
    );
  const keys = [
    ...property.photos.map((p) => p.key),
    ...property.inventoryItems.map((i) => i.photoKey ?? ""),
    ...property.houseInfoSections.flatMap((s) => imageKeys(s.body)),
  ].filter(Boolean);
  try {
    await prisma.property.delete({ where: { id } });
  } catch {
    // Une réservation a pu être ajoutée entre-temps (la base refuse alors la suppression).
    return fail("Suppression impossible : ce logement est encore lié à des réservations.");
  }
  await Promise.all(keys.map((k) => deletePhoto(k).catch(() => {})));
  revalidatePath("/proprio", "layout");
  redirect("/proprio/logements");
}

// ---------------- Équipe (comptes propriétaire et ménage) ----------------

export async function createAccount(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const fail = (error: string): FormState => ({ error, values: { ...values(fd), password: "" }, n: Date.now() });
  const name = str(fd, "name", 100);
  const email = str(fd, "email", 200).toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Adresse e-mail non valide.");
  if (password.length < 12) return fail("Le mot de passe doit faire au moins 12 caractères.");
  const role = str(fd, "role", 20) === "proprietaire" ? "proprietaire" : "menage";
  // Adresse unique sur toute la plateforme (tous espaces confondus).
  if (await basePrisma.user.findUnique({ where: { email } })) return fail("Un compte existe déjà avec cet e-mail.");
  const organizationId = await requireOrgId();
  // Client brut : le nouveau compte n'est membre de l'espace qu'une fois créé (RLS sur User).
  await basePrisma.user.create({
    data: { name, email, role, passwordHash: await hashPassword(password), memberships: { create: { organizationId, role } } },
  });
  revalidatePath("/proprio/equipe");
  return { n: Date.now() };
}

export async function setUserActive(userId: number, active: boolean) {
  const me = await requireOwner();
  if (userId === me.id) return;
  const { count } = await prisma.user.updateMany({ where: { id: userId, ...(await memberOfCurrentOrg()) }, data: { active } });
  if (count && !active) await prisma.session.deleteMany({ where: { userId } });
  revalidatePath("/proprio/equipe");
}

export async function resetPassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireOwner();
  const userId = Number(fd.get("userId"));
  const password = String(fd.get("password") ?? "");
  if (password.length < 12) return { error: "Au moins 12 caractères.", n: Date.now() };
  const u = await prisma.user.findFirst({ where: { id: userId, ...(await memberOfCurrentOrg()) } });
  // Tous les comptes sauf le sien (qui se change avec npm run create-user).
  if (!u || u.id === me.id) return { error: "Compte introuvable.", n: Date.now() };
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(password) } });
  await prisma.session.deleteMany({ where: { userId } });
  revalidatePath("/proprio/equipe");
  return { n: Date.now(), values: { ok: "1" } };
}
