import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { prisma } from "@/lib/db";
import { formatDateTime, formatDayLong } from "@/lib/dates";
import { clientName } from "@/lib/format";
import { STATUS_LABELS } from "@/lib/guest/format";
import { getActiveInventory } from "@/lib/guest/data";
import { readPhoto } from "@/lib/storage";

// PDF d'un état des lieux : entrée et sortie côte à côte, anomalies, signatures et photos.

const A4 = { w: 595.28, h: 841.89 };
const M = 40; // marge
const MAX_PHOTOS = 36;
const GREY = rgb(0.45, 0.42, 0.4);
const RED = rgb(0.8, 0.1, 0.2);
const AMBER = rgb(0.75, 0.45, 0);
const GREEN = rgb(0.05, 0.5, 0.3);

type Check = { status: string; qty: number | null; comment: string | null };

export async function buildInspectionPdf(reservationId: number): Promise<{ bytes: Uint8Array; filename: string } | null> {
  const r = await prisma.reservation.findUnique({
    where: { id: reservationId },
    include: {
      client: true,
      property: true,
      inventoryChecks: { include: { item: true } },
      exitChecks: { include: { item: true } },
      inventorySubmission: true,
      exitSubmission: { include: { user: true, closedBy: true } },
      inspectionPhotos: { orderBy: { createdAt: "asc" } },
      anomalies: { include: { item: true }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!r) return null;

  const doc = await PDFDocument.create();
  doc.setTitle(`État des lieux - ${r.property.name} - ${clientName(r.client)}`);
  doc.setCreator("Logement réservations");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const w = new Writer(doc, font, bold);

  // --- En-tête
  w.text("État des lieux", { size: 20, font: bold });
  w.text(r.property.name + (r.property.address ? ` - ${r.property.address}` : ""), { size: 11, color: GREY });
  w.gap(6);
  w.text(`Client : ${clientName(r.client)}`, { size: 11 });
  w.text(`Séjour : du ${formatDayLong(r.checkIn)} au ${formatDayLong(r.checkOut)}`, { size: 11 });
  w.text(`Document généré le ${formatDateTime(new Date())}`, { size: 9, color: GREY });
  w.gap(10);

  // --- Inventaire côte à côte
  const entry = new Map<number, Check>(r.inventoryChecks.map((c) => [c.itemId, c]));
  const exit = new Map<number, Check>(r.exitChecks.map((c) => [c.itemId, c]));
  const items: { id: number; name: string; category: string; expectedQty: number }[] = await getActiveInventory(r.propertyId);
  for (const c of [...r.inventoryChecks, ...r.exitChecks]) if (!items.some((i) => i.id === c.itemId)) items.push(c.item);

  w.heading("Inventaire");
  const cols = [M, M + 215, M + 365]; // objet | entrée | sortie
  const colW = [205, 145, A4.w - M - (M + 365)];
  const header = () => {
    w.ensure(18);
    w.at(cols[0], "Objet", 9, bold, GREY);
    w.at(cols[1], "Entrée (client)", 9, bold, GREY);
    w.at(cols[2], "Sortie (ménage)", 9, bold, GREY);
    w.y -= 13;
    w.line();
  };
  header();
  let family = "";
  for (const it of items) {
    if (it.category !== family) {
      family = it.category;
      w.ensure(30, header);
      w.y -= 4;
      w.at(cols[0], family, 10, bold);
      w.y -= 14;
    }
    const e = entry.get(it.id);
    const x = exit.get(it.id);
    const name = w.wrap(it.name + (it.expectedQty > 1 ? ` x ${it.expectedQty}` : ""), font, 9, colW[0]);
    const ce = cellLines(w, e, it.expectedQty, colW[1]);
    const cx = cellLines(w, x, it.expectedQty, colW[2]);
    const lines = Math.max(name.length, ce.length, cx.length);
    const h = lines * 11 + 4;
    w.ensure(h, header);
    const top = w.y;
    const isNew = x && x.status !== "ok" && (!e || e.status === "ok");
    if (isNew) w.page.drawRectangle({ x: M - 4, y: top - h + 8, width: A4.w - 2 * M + 8, height: h, color: rgb(1, 0.93, 0.94) });
    name.forEach((l, i) => w.at(cols[0], l, 9, font, undefined, top - i * 11));
    ce.forEach((l, i) => w.at(cols[1], l.text, 9, i === 0 ? bold : font, l.color, top - i * 11));
    cx.forEach((l, i) => w.at(cols[2], l.text, 9, i === 0 ? bold : font, l.color, top - i * 11));
    w.y = top - h;
  }
  w.gap(8);

  // --- Anomalies
  const free = r.anomalies.filter((a) => !a.itemId);
  if (r.anomalies.length) {
    w.heading("Anomalies signalées");
    for (const a of r.anomalies) {
      const what = a.item ? a.item.name : a.title;
      const kind = a.kind === "autre" ? "Problème" : (STATUS_LABELS[a.kind] ?? a.kind);
      const when = a.phase === "entree" ? "à l'arrivée" : "au départ";
      w.para(`- ${what} : ${kind} (${when})${a.comment ? ` - « ${a.comment} »` : ""}`, 10);
      if (a.status === "traitee") w.para(`  Traitée${a.resolution ? ` : ${a.resolution}` : ""}`, 9, GREEN);
    }
    w.gap(8);
  }

  // --- Validation et signatures
  w.heading("Validation et signatures");
  const sigs: { title: string; lines: string[]; key: string | null | undefined }[] = [
    {
      title: "Entrée - client",
      lines: r.inventorySubmission
        ? [`Validée le ${formatDateTime(r.inventorySubmission.submittedAt)}`, `par ${r.inventorySubmission.signatureName}`, ...(r.inventorySubmission.generalComment ? [`« ${r.inventorySubmission.generalComment} »`] : [])]
        : ["Non validée"],
      key: r.inventorySubmission?.signatureKey,
    },
    {
      title: "Sortie - ménage",
      lines: r.exitSubmission
        ? [`Validée le ${formatDateTime(r.exitSubmission.submittedAt)}`, `par ${r.exitSubmission.signatureName || r.exitSubmission.user?.name || r.exitSubmission.user?.email || "-"}`, ...(r.exitSubmission.generalComment ? [`« ${r.exitSubmission.generalComment} »`] : [])]
        : ["Non validée"],
      key: r.exitSubmission?.signatureKey,
    },
    {
      title: "Clôture - propriétaire",
      lines: r.exitSubmission?.closedAt
        ? [`Clôturée le ${formatDateTime(r.exitSubmission.closedAt)}`, ...(r.exitSubmission.closedBy ? [`par ${r.exitSubmission.closedBy.name || r.exitSubmission.closedBy.email}`] : []), ...(r.exitSubmission.closingNote ? [`« ${r.exitSubmission.closingNote} »`] : [])]
        : ["Non clôturée"],
      key: r.exitSubmission?.ownerSignatureKey,
    },
  ];
  const boxW = (A4.w - 2 * M - 20) / 3;
  const textLines = sigs.map((s) => s.lines.flatMap((l) => w.wrap(l, font, 8.5, boxW - 8)).slice(0, 6));
  const boxH = 16 + Math.max(...textLines.map((l) => l.length)) * 10.5 + 62;
  w.ensure(boxH);
  const top = w.y;
  for (let i = 0; i < 3; i++) {
    const x = M + i * (boxW + 10);
    w.page.drawRectangle({ x, y: top - boxH + 8, width: boxW, height: boxH, borderColor: rgb(0.85, 0.83, 0.8), borderWidth: 0.8 });
    w.at(x + 6, sigs[i].title, 9, bold, undefined, top - 4);
    textLines[i].forEach((l, j) => w.at(x + 6, l, 8.5, font, GREY, top - 18 - j * 10.5));
    const img = sigs[i].key ? await embed(doc, sigs[i].key!) : null;
    if (img) {
      const scale = Math.min((boxW - 12) / img.width, 52 / img.height);
      w.page.drawImage(img, { x: x + 6, y: top - boxH + 14, width: img.width * scale, height: img.height * scale });
    }
  }
  w.y = top - boxH - 4;
  w.para("Signatures simples dessinées à l'écran, sans valeur de signature électronique qualifiée.", 7.5, GREY);

  // --- Photos (remarques d'abord, puis photos générales), en annexe
  const itemName = new Map(items.map((i) => [i.id, i.name]));
  const freeTitle = new Map(free.map((a) => [a.id, a.title]));
  const ordered = [...r.inspectionPhotos].sort((a, b) => Number(!a.itemId && !a.anomalyId) - Number(!b.itemId && !b.anomalyId));
  const shots = ordered.slice(0, MAX_PHOTOS);
  if (shots.length) {
    w.newPage();
    w.heading(`Photos${r.inspectionPhotos.length > MAX_PHOTOS ? ` (${MAX_PHOTOS} premières sur ${r.inspectionPhotos.length})` : ""}`);
    const cell = (A4.w - 2 * M - 20) / 3;
    let i = 0;
    for (const p of shots) {
      const img = await embed(doc, p.key);
      if (!img) continue;
      const col = i % 3;
      if (col === 0) w.ensure(cell + 22);
      const x = M + col * (cell + 10);
      const scale = Math.min(cell / img.width, cell / img.height);
      const iw = img.width * scale;
      const ih = img.height * scale;
      w.page.drawImage(img, { x: x + (cell - iw) / 2, y: w.y - cell + (cell - ih), width: iw, height: ih });
      const label = `${p.phase === "entree" ? "Entrée" : "Sortie"} · ${
        p.anomalyId ? (freeTitle.get(p.anomalyId) ?? "Problème") : p.itemId ? (itemName.get(p.itemId) ?? "Objet") : "Photo générale"
      }`;
      w.at(x, w.wrap(label, font, 8, cell)[0], 8, font, GREY, w.y - ih - 11);
      i++;
      if (col === 2) w.y -= cell + 22;
    }
  }

  // Numéros de page
  const pages = doc.getPages();
  pages.forEach((pg, i) => pg.drawText(`${i + 1} / ${pages.length}`, { x: A4.w - M - 30, y: 20, size: 8, font, color: GREY }));

  const bytes = await doc.save();
  const slug = (s: string) => s.normalize("NFD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
  const day = r.checkIn.toISOString().slice(0, 10);
  return { bytes, filename: `etat-des-lieux-${slug(r.client.lastName) || "sejour"}-${day}.pdf` };
}

function cellLines(w: Writer, c: Check | undefined, expected: number, width: number) {
  if (!c) return [{ text: "-", color: GREY }];
  const color = c.status === "ok" ? GREEN : c.status === "abime" ? RED : AMBER;
  const out = [{ text: (STATUS_LABELS[c.status] ?? c.status) + (c.qty != null ? ` (${c.qty}/${expected})` : ""), color }];
  if (c.comment) for (const l of w.wrap(`« ${c.comment} »`, w.font, 9, width)) out.push({ text: l, color: GREY });
  return out;
}

async function embed(doc: PDFDocument, key: string): Promise<PDFImage | null> {
  const f = await readPhoto(key);
  if (!f) return null;
  try {
    if (f.type === "image/png" || key.endsWith(".png")) return await doc.embedPng(f.bytes);
    if (f.type === "image/jpeg" || key.endsWith(".jpg")) return await doc.embedJpg(f.bytes);
  } catch {
    /* image illisible : ignorée */
  }
  return null; // WebP / HEIC : non pris en charge par le PDF
}

/** Mise en page simple de haut en bas, avec saut de page automatique. */
class Writer {
  page: PDFPage;
  y = A4.h - M;
  private safe = new Map<string, boolean>();
  constructor(
    private doc: PDFDocument,
    public font: PDFFont,
    private bold: PDFFont,
  ) {
    this.page = doc.addPage([A4.w, A4.h]);
  }
  newPage() {
    this.page = this.doc.addPage([A4.w, A4.h]);
    this.y = A4.h - M;
  }
  ensure(h: number, onNew?: () => void) {
    if (this.y - h < M) {
      this.newPage();
      onNew?.();
    }
  }
  gap(h: number) {
    this.y -= h;
  }
  line() {
    this.page.drawLine({ start: { x: M, y: this.y + 8 }, end: { x: A4.w - M, y: this.y + 8 }, thickness: 0.5, color: rgb(0.85, 0.83, 0.8) });
  }
  /** Retire les caractères que la police standard ne sait pas écrire (émojis…). */
  clean(s: string, font: PDFFont) {
    let out = "";
    for (const ch of s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/→/g, "->").replace(/[–—]/g, "-")) {
      let ok = this.safe.get(ch);
      if (ok === undefined) {
        try {
          font.widthOfTextAtSize(ch, 10);
          ok = true;
        } catch {
          ok = false;
        }
        this.safe.set(ch, ok);
      }
      if (ok) out += ch;
    }
    return out;
  }
  wrap(s: string, font: PDFFont, size: number, width: number): string[] {
    const lines: string[] = [];
    for (const para of this.clean(s, font).split("\n")) {
      let cur = "";
      for (const word of para.split(" ")) {
        const next = cur ? `${cur} ${word}` : word;
        if (font.widthOfTextAtSize(next, size) <= width || !cur) cur = next;
        else {
          lines.push(cur);
          cur = word;
        }
      }
      lines.push(cur);
    }
    return lines;
  }
  at(x: number, s: string, size: number, font: PDFFont, color = rgb(0.1, 0.1, 0.1), y = this.y) {
    this.page.drawText(this.clean(s, font), { x, y, size, font, color });
  }
  text(s: string, o: { size: number; font?: PDFFont; color?: ReturnType<typeof rgb> }) {
    const f = o.font ?? this.font;
    for (const l of this.wrap(s, f, o.size, A4.w - 2 * M)) {
      this.ensure(o.size + 4);
      this.at(M, l, o.size, f, o.color);
      this.y -= o.size + 4;
    }
  }
  para(s: string, size: number, color?: ReturnType<typeof rgb>) {
    this.text(s, { size, color });
  }
  heading(s: string) {
    this.ensure(40);
    this.y -= 4;
    this.text(s, { size: 13, font: this.bold });
    this.y -= 4;
  }
}
