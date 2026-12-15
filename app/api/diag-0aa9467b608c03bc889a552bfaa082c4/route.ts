// TEMPORAIRE : diagnostic de la connexion à la base sur Vercel. À supprimer.
import { prisma } from "@/lib/db";

function describe(raw?: string) {
  if (!raw) return "absente";
  try {
    const u = new URL(raw.trim());
    return {
      quotes: /^["']|["']$/.test(raw.trim()),
      startsWithName: /^[A-Z_]+=/.test(raw.trim()),
      protocol: u.protocol,
      host: u.hostname,
      port: u.port,
      user: u.username,
      passwordLength: decodeURIComponent(u.password).length,
      passwordHasBrackets: /[\[\]]/.test(u.password),
      db: u.pathname,
      params: [...u.searchParams.keys()],
    };
  } catch {
    return { parseError: true, length: raw.length, start: raw.slice(0, 14) };
  }
}

export async function GET() {
  const out: Record<string, unknown> = {
    DATABASE_URL: describe(process.env.DATABASE_URL),
    DIRECT_URL: describe(process.env.DIRECT_URL),
    SUPABASE_URL: process.env.SUPABASE_URL ?? "absente",
    SERVICE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY ? `présente (${process.env.SUPABASE_SERVICE_ROLE_KEY.length} car.)` : "absente",
    APP_URL: process.env.APP_URL ?? "absente",
  };
  try {
    out.users = await prisma.user.count();
    out.db = "OK";
  } catch (e) {
    const err = e as { name?: string; code?: string; errorCode?: string; message?: string };
    out.db = { name: err.name, code: err.code ?? err.errorCode, message: (err.message ?? "").replace(/postgres(ql)?:\/\/[^\s"']+/g, "[url]").slice(-800) };
  }
  return Response.json(out);
}
