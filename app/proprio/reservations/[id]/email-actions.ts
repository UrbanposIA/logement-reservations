"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { sendGuestEmail } from "@/lib/email/guest-email";
import { isEmailKind, type EmailKind } from "@/lib/email/kinds";

/** Bouton « Envoyer / Renvoyer » d'un e-mail dans la fiche réservation. */
export async function sendEmailNow(id: number, kind: EmailKind) {
  await requireOwner();
  if (!isEmailKind(kind)) return;
  const res = await sendGuestEmail(id, kind, { auto: false });
  revalidatePath(`/proprio/reservations/${id}`);
  redirect(`/proprio/reservations/${id}?email=${res.ok ? "envoye" : "erreur"}#email`);
}
