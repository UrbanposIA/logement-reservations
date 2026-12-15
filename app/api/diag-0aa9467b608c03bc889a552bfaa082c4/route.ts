// TEMPORAIRE : diagnostic de la connexion à la base sur Vercel. À supprimer.
import { prisma } from "@/lib/db";
import { PrismaClient } from "@prisma/client";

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
  // Essai des poolers partagés Supabase (IPv4) avec le même mot de passe.
  const raw = process.env.DATABASE_URL?.trim();
  if (raw) {
    const base = new URL(raw);
    const ref = base.hostname.split(".")[1] ?? "";
    const tests: Record<string, string> = {};
    for (const h of ["aws-0-eu-central-1", "aws-1-eu-central-1"]) {
      const u = new URL(raw);
      u.hostname = `${h}.pooler.supabase.com`;
      u.port = "6543";
      u.username = `postgres.${ref}`;
      u.search = "?pgbouncer=true&connection_limit=1";
      const c = new PrismaClient({ datasourceUrl: u.toString() });
      try {
        await c.$queryRawUnsafe("select 1");
        tests[h] = "OK";
      } catch (e) {
        tests[h] = ((e as Error).message ?? "").replace(/postgres(ql)?:\/\/[^\s"']+/g, "[url]").slice(-200);
      } finally {
        await c.$disconnect().catch(() => {});
      }
    }
    out.poolers = tests;
  }
  return Response.json(out);
}
