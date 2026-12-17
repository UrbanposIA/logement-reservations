"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { saveCleanerPermissions, updateAppSettings } from "@/lib/settings";
import { RETENTION_CHOICES } from "@/lib/photo-retention";
import { ACCESS_LIMIT_DAYS } from "@/lib/permissions";
import { deeplTranslate } from "@/lib/deepl";
import { seal } from "@/lib/secret-box";
import { EMAIL_RE, FROM_RE, sendMail } from "@/lib/email/send";
import { appUrl, renderGuestEmail, sampleStay } from "@/lib/email/guest-email";
import { isEmailKind, KINDS } from "@/lib/email/kinds";
import { isLang, type Lang } from "@/lib/guest/i18n";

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

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Page client d'un logement : langue, horaires, contacts, urgence, caution. */
export async function saveGuestPage(fd: FormData) {
  await requireOwner();
  const propertyId = Math.round(Number(fd.get("propertyId")));
  if (!propertyId) return;
  const str = (k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
  const time = (k: string) => (TIME.test(str(k, 5)) ? str(k, 5) : "");
  const lang = str("guestLanguage", 10);
  await prisma.property.update({
    where: { id: propertyId },
    data: {
      guestLanguage: ["auto", "fr", "en", "nl"].includes(lang) ? lang : "auto",
      checkInTime: time("checkInTime"),
      checkOutTime: time("checkOutTime"),
      contactName: str("contactName", 120),
      contactPhone: str("contactPhone", 40),
      contactEmail: str("contactEmail", 200),
      emergencyInfo: str("emergencyInfo", 2000),
      depositAmount: str("depositAmount", 60),
      depositTerms: str("depositTerms", 4000),
      accessCode: str("accessCode", 500),
      accessCodeDaysBefore: Math.min(30, Math.max(0, Math.round(Number(fd.get("accessCodeDaysBefore")) || 0))),
    },
  });
  revalidatePath("/proprio", "layout");
  redirect(`/proprio/parametres?logement=${propertyId}&ok=page`);
}

/** Notifications dans l'appli. */
export async function saveNotifications(fd: FormData) {
  await requireOwner();
  await updateAppSettings({
    notifyMessages: fd.get("notifyMessages") === "on",
    notifyAnomalies: fd.get("notifyAnomalies") === "on",
    notifyExitToClose: fd.get("notifyExitToClose") === "on",
  });
  revalidatePath("/proprio", "layout");
  redirect("/proprio/parametres?ok=notifications#notifications");
}

/** Durée de conservation des photos d'état des lieux. */
export async function savePhotoRetention(fd: FormData) {
  await requireOwner();
  const n = Number(fd.get("months"));
  await updateAppSettings({ photoRetentionMonths: (RETENTION_CHOICES as readonly number[]).includes(n) ? n : null });
  redirect("/proprio/parametres?ok=photos#photos");
}

/** Clé DeepL : enregistrer (chiffrée), tester ou supprimer. */
export async function saveDeeplKey(fd: FormData) {
  await requireOwner();
  const op = String(fd.get("op") ?? "");
  const typed = String(fd.get("deeplKey") ?? "").trim().slice(0, 200);
  const back = (q: string) => redirect(`/proprio/parametres?${q}#traduction`);

  if (op === "supprimer") {
    await prisma.appSettings.upsert({ where: { id: 1 }, create: { id: 1, deeplKey: null }, update: { deeplKey: null } });
    back("ok=deepl-supprimee");
  }
  // Tester : la clé tapée si elle est remplie, sinon celle déjà enregistrée.
  let result: string | null = null;
  let error: string | null = null;
  try {
    [result] = await deeplTranslate(["Bienvenue dans la maison"], "en", typed || undefined);
  } catch (e) {
    error = e instanceof Error ? e.message : "Erreur";
  }
  const refused = error?.startsWith("Clé DeepL refusée");
  if (op === "enregistrer" && typed && !refused) {
    await prisma.appSettings.upsert({ where: { id: 1 }, create: { id: 1, deeplKey: seal(typed) }, update: { deeplKey: seal(typed) } });
    revalidatePath("/proprio", "layout");
  }
  const saved = op === "enregistrer" && typed && !refused ? "ok=deepl&" : "";
  if (error) back(`${saved}deepl=erreur&msg=${encodeURIComponent(error)}`);
  back(`${saved || "ok=deepl-test&"}essai=${encodeURIComponent(result ?? "")}`);
}

/** E-mails aux clients : fournisseur (SMTP ou Resend), secrets chiffrés, expéditeur, envois automatiques. */
export async function saveEmailSettings(fd: FormData) {
  await requireOwner();
  const back = (q: string) => redirect(`/proprio/parametres?${q}#emails`);
  const off = { emailAuto: false, emailReminder: false, emailDeparture: false, emailReview: false };
  if (fd.get("op") === "supprimer-cle") {
    await prisma.appSettings.upsert({ where: { id: 1 }, create: { id: 1, resendKey: null, ...off }, update: { resendKey: null, ...off } });
    back("ok=email-cle-supprimee");
  }
  if (fd.get("op") === "supprimer-smtp") {
    await prisma.appSettings.upsert({ where: { id: 1 }, create: { id: 1, smtpPass: null, ...off }, update: { smtpPass: null, ...off } });
    back("ok=email-smtp-supprime");
  }
  const err = (m: string) => back(`email=erreur&msg=${encodeURIComponent(m)}`);
  const provider = fd.get("emailProvider") === "smtp" ? "smtp" : "resend";
  const key = String(fd.get("resendKey") ?? "").trim().slice(0, 200);
  const from = String(fd.get("emailFrom") ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
  const host = String(fd.get("smtpHost") ?? "").trim().toLowerCase().slice(0, 200);
  const port = Math.round(Number(fd.get("smtpPort") || 465));
  const user = String(fd.get("smtpUser") ?? "").trim().slice(0, 200);
  const pass = String(fd.get("smtpPass") ?? "").slice(0, 300);
  if (key && !/^re_[A-Za-z0-9_-]{10,}$/.test(key)) err("Une clé Resend commence par « re_ ».");
  if (from && !FROM_RE.test(from)) err("Expéditeur invalide. Exemple : Villa des Pins <sejour@mondomaine.be>");
  if (host && !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host)) err("Serveur SMTP invalide. Exemple : mail.mondomaine.be");
  if (![465, 587, 25, 2525].includes(port)) err("Port SMTP : 465 (SSL/TLS) ou 587 (STARTTLS).");
  const data = {
    emailProvider: provider,
    emailFrom: from,
    smtpHost: host,
    smtpPort: port,
    smtpUser: user,
    emailAuto: fd.get("emailAuto") === "on",
    emailReminder: fd.get("emailReminder") === "on",
    emailDeparture: fd.get("emailDeparture") === "on",
    emailReview: fd.get("emailReview") === "on",
    ...(key ? { resendKey: seal(key) } : {}),
    ...(pass ? { smtpPass: seal(pass) } : {}),
  };
  await prisma.appSettings.upsert({ where: { id: 1 }, create: { id: 1, ...data }, update: data });
  revalidatePath("/proprio", "layout");
  back("ok=emails");
}

/** Modèle d'un e-mail d'un logement (français ; EN/NL via les traductions). Vide = texte par défaut. */
export async function saveEmailTemplate(fd: FormData) {
  await requireOwner();
  const propertyId = Math.round(Number(fd.get("propertyId")));
  const kind = fd.get("kind");
  if (!propertyId || !isEmailKind(kind)) return;
  const def = KINDS[kind];
  const norm = (s: string) => s.replace(/\r\n/g, "\n").trim();
  let subject = norm(String(fd.get("subject") ?? "")).replace(/\s+/g, " ").slice(0, 250);
  let body = norm(String(fd.get("body") ?? "")).slice(0, 8000);
  if (fd.get("op") === "defaut") {
    subject = "";
    body = "";
  }
  if (subject === def.defaults.fr.subject) subject = "";
  if (body === def.defaults.fr.body) body = "";
  const data: Record<string, string> = { [def.subjectField]: subject, [def.bodyField]: body };
  if (kind === "avis") {
    const url = String(fd.get("reviewUrl") ?? "").trim().slice(0, 500);
    if (url && !/^https?:\/\/\S+$/i.test(url)) {
      redirect(`/proprio/parametres?logement=${propertyId}&type=${kind}&email=erreur&msg=${encodeURIComponent("Le lien d'avis doit commencer par https://")}#email-${kind}`);
    }
    data.reviewUrl = url;
  }
  await prisma.property.update({ where: { id: propertyId }, data });
  revalidatePath("/proprio", "layout");
  redirect(`/proprio/parametres?logement=${propertyId}&ok=email-modele&type=${kind}#email-${kind}`);
}

/** E-mail d'essai : un modèle du logement avec un séjour fictif, envoyé à l'adresse tapée. */
export async function sendTestEmail(fd: FormData) {
  await requireOwner();
  const propertyId = Math.round(Number(fd.get("propertyId")));
  const to = String(fd.get("to") ?? "").trim().slice(0, 200);
  const lang = isLang(fd.get("lang")) ? (fd.get("lang") as Lang) : "fr";
  const kindParam = fd.get("kind");
  const kind = isEmailKind(kindParam) ? kindParam : "bienvenue";
  const back = (q: string) => redirect(`/proprio/parametres?logement=${propertyId}&${q}#emails`);
  if (!EMAIL_RE.test(to)) back(`email=erreur&msg=${encodeURIComponent("Adresse d'essai invalide.")}`);
  const property = await prisma.property.findUnique({ where: { id: propertyId } });
  if (!property) return;
  const mail = renderGuestEmail(kind, sampleStay(property, kind, to, lang), `${await appUrl()}/apercu/${property.id}`, lang);
  const res = await sendMail({ to, ...mail, subject: `[Essai] ${mail.subject}`, replyTo: property.contactEmail || undefined });
  if (!res.ok) back(`email=erreur&msg=${encodeURIComponent(res.error)}`);
  back(`ok=email-essai&a=${encodeURIComponent(to)}`);
}
