import "server-only";
import { prisma } from "@/lib/db";
import { open } from "@/lib/secret-box";

// Envoi d'e-mails avec Resend (resend.com). La clé API et l'adresse d'expédition sont saisies
// dans Paramètres (clé chiffrée, comme la clé DeepL), pas en variables d'environnement :
// chaque propriétaire utilise son propre compte et son propre domaine.

export type EmailConfig = { key: string | null; from: string; auto: boolean; unreadable: boolean };

export async function emailConfig(): Promise<EmailConfig> {
  const row = await prisma.appSettings.findUnique({ where: { id: 1 }, select: { resendKey: true, emailFrom: true, emailAuto: true } });
  const key = open(row?.resendKey);
  return { key, from: row?.emailFrom ?? "", auto: row?.emailAuto ?? false, unreadable: Boolean(row?.resendKey && !key) };
}

/** « Nom <adresse@domaine> » ou « adresse@domaine ». */
export const FROM_RE = /^(?:[^<>@\r\n]{1,100}<[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+>|[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+)$/;
export const EMAIL_RE = /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/;

export type Mail = { to: string; subject: string; html: string; text: string; replyTo?: string; idempotencyKey?: string };
export type SendResult = { ok: true; id: string } | { ok: false; error: string };

export async function sendMail(mail: Mail, override?: { key?: string; from?: string }): Promise<SendResult> {
  const cfg = await emailConfig();
  const key = override?.key || cfg.key;
  const from = override?.from || cfg.from;
  if (!key) return { ok: false, error: "Envoi d'e-mails non configuré : ajoutez la clé Resend dans Paramètres." };
  if (!FROM_RE.test(from)) return { ok: false, error: "Adresse d'expédition manquante ou invalide (Paramètres)." };
  if (!EMAIL_RE.test(mail.to)) return { ok: false, error: `Adresse du client invalide : « ${mail.to} ».` };

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(mail.idempotencyKey ? { "Idempotency-Key": mail.idempotencyKey } : {}),
    },
    body: JSON.stringify({
      from,
      to: [mail.to],
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      ...(mail.replyTo && EMAIL_RE.test(mail.replyTo) ? { reply_to: mail.replyTo } : {}),
    }),
    cache: "no-store",
  }).catch(() => null);
  if (!res) return { ok: false, error: "Resend est injoignable pour le moment." };
  const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string; name?: string };
  if (res.ok && data.id) return { ok: true, id: data.id };
  if (res.status === 401 || res.status === 403) {
    const msg = data.message ?? "";
    if (/domain/i.test(msg)) return { ok: false, error: `Domaine d'envoi pas encore vérifié chez Resend (${msg}).` };
    return { ok: false, error: `Clé Resend refusée${msg ? ` (${msg})` : ""}.` };
  }
  if (res.status === 429) return { ok: false, error: "Limite d'envoi Resend atteinte, réessayez plus tard." };
  return { ok: false, error: `Resend a refusé l'envoi (erreur ${res.status}${data.message ? ` : ${data.message}` : ""}).` };
}
