"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { parseDay } from "@/lib/dates";
import { isPaymentKind, parseEuros, PAYMENT_METHODS } from "@/lib/money";

const back = (id: number, q = "") => `/proprio/reservations/${id}${q}#paiements`;

/** Ajoute un acompte, un solde, un remboursement ou un mouvement de caution. */
export async function addPayment(reservationId: number, fd: FormData) {
  await requireOwner();
  const get = (k: string, max = 500) => String(fd.get(k) ?? "").trim().slice(0, max);
  const kind = get("kind", 30);
  const amountCents = parseEuros(get("amount", 30));
  const date = parseDay(get("date", 10));
  const method = get("method", 30);
  if (!isPaymentKind(kind) || !amountCents || amountCents <= 0 || !date) {
    redirect(back(reservationId, "?paiement=erreur"));
  }
  if (!(await prisma.reservation.findUnique({ where: { id: reservationId }, select: { id: true } }))) return;
  await prisma.payment.create({
    data: {
      reservationId,
      kind,
      amountCents,
      date,
      method: method in PAYMENT_METHODS ? method : "",
      note: get("note"),
    },
  });
  revalidatePath("/proprio", "layout");
  redirect(back(reservationId));
}

export async function deletePayment(reservationId: number, paymentId: number) {
  await requireOwner();
  await prisma.payment.deleteMany({ where: { id: paymentId, reservationId } });
  revalidatePath("/proprio", "layout");
  redirect(back(reservationId));
}
