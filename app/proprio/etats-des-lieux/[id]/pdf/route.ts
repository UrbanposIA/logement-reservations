import { requireOwner } from "@/lib/auth";
import { buildInspectionPdf } from "@/lib/edl-pdf";

// Téléchargement du PDF de l'état des lieux d'un séjour (propriétaire uniquement).
export async function GET(_req: Request, ctx: RouteContext<"/proprio/etats-des-lieux/[id]/pdf">) {
  await requireOwner();
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return new Response("Introuvable", { status: 404 });
  const pdf = await buildInspectionPdf(id);
  if (!pdf) return new Response("Introuvable", { status: 404 });
  return new Response(Buffer.from(pdf.bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${pdf.filename}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
