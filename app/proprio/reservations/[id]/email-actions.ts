"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { sendWelcome } from "@/lib/email/welcome";

/** Bouton « Envoyer / Renvoyer l'e-mail » de la fiche réservation. */
export async function sendWelcomeNow(id: number) {
  await requireOwner();
  const res = await sendWelcome(id, { auto: false });
  revalidatePath(`/proprio/reservations/${id}`);
  redirect(`/proprio/reservations/${id}?email=${res.ok ? "envoye" : "erreur"}#email`);
}
