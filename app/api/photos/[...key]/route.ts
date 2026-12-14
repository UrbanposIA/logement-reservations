import { readFile } from "fs/promises";
import { verifyLocalPhoto } from "@/lib/storage";

// Photos en local uniquement (en ligne, les URL signées viennent de Supabase Storage).
const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic" };

export async function GET(req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join("/");
  const url = new URL(req.url);
  const file = verifyLocalPhoto(key, Number(url.searchParams.get("exp")), url.searchParams.get("sig") ?? "");
  if (!file) return new Response("Introuvable", { status: 404 });
  try {
    const body = await readFile(file);
    return new Response(body, {
      headers: { "Content-Type": TYPES[key.split(".").pop() ?? ""] ?? "application/octet-stream", "Cache-Control": "private, max-age=3600" },
    });
  } catch {
    return new Response("Introuvable", { status: 404 });
  }
}
