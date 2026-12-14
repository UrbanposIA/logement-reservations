import { prisma } from "@/lib/db";
import { clientName } from "@/lib/format";

export async function clientOptions() {
  const clients = await prisma.client.findMany({ orderBy: [{ lastName: "asc" }, { firstName: "asc" }] });
  return clients.map((c) => ({ id: c.id, label: clientName(c) + (c.email ? ` (${c.email})` : "") }));
}
