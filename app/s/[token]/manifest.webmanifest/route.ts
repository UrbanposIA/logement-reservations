import { findReservationByToken } from "@/lib/access";

// Manifeste propre à chaque séjour : l'app installée par le client s'ouvre directement sur son lien.
export async function GET(_req: Request, ctx: RouteContext<"/s/[token]/manifest.webmanifest">) {
  const { token } = await ctx.params;
  const access = await findReservationByToken(token);
  if (!access) return new Response("Introuvable", { status: 404 });
  const p = access.reservation.property;
  const name = p.publicName || p.name || "Votre séjour";
  const path = `/s/${token}`;
  const manifest = {
    id: path,
    name,
    short_name: name.length > 12 ? "Séjour" : name,
    start_url: path,
    scope: path,
    display: "standalone",
    background_color: "#fafaf9",
    theme_color: "#fafaf9",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8" },
  });
}
