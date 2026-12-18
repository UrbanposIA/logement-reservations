import { NextResponse, type NextRequest } from "next/server";
import { GUEST_TOKEN_HEADER } from "@/lib/tenant-header";

/**
 * Espace client du lien voyageur : sur /s/[token]/…, l'espace est celui de la réservation.
 * L'en-tête est toujours retiré d'abord, pour qu'on ne puisse pas l'envoyer soi-même ailleurs.
 */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.delete(GUEST_TOKEN_HEADER);
  const m = /^\/s\/([A-Za-z0-9_-]{20,})(?:\/|$)/.exec(request.nextUrl.pathname);
  if (m) headers.set(GUEST_TOKEN_HEADER, m[1]);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sw.js|app.webmanifest|icons/).*)"],
};
