// Crée un compte, ou change son mot de passe s'il existe déjà.
// Usage : npm run create-user -- adresse@exemple.be "mot de passe" [proprietaire|menage] ["Nom affiché"]
// Le compte propriétaire se crée ainsi ; les comptes ménage peuvent aussi se créer depuis /proprio/equipe.
// Espace client : ORG_ID=… (par défaut 1, créé s'il n'existe pas).
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const [emailArg, password, roleArg = "proprietaire", name = ""] = process.argv.slice(2);
if (!emailArg || !password) {
  console.error('Usage : npm run create-user -- adresse@exemple.be "mot de passe" [proprietaire|menage] ["Nom"]');
  process.exit(1);
}
if (password.length < 12) {
  console.error("Le mot de passe doit faire au moins 12 caractères.");
  process.exit(1);
}
if (!["proprietaire", "menage"].includes(roleArg)) {
  console.error("Rôle inconnu : proprietaire ou menage.");
  process.exit(1);
}
const email = emailArg.trim().toLowerCase();
const prisma = new PrismaClient();
const passwordHash = await bcrypt.hash(password, 12);
const orgId = Number(process.env.ORG_ID ?? 1);
await prisma.organization.upsert({ where: { id: orgId }, create: { id: orgId, name: "Mon espace" }, update: {} });
const existing = await prisma.user.findUnique({ where: { email } });
if (existing) {
  await prisma.user.update({ where: { id: existing.id }, data: { passwordHash, active: true } });
  await prisma.session.deleteMany({ where: { userId: existing.id } });
  console.log("Mot de passe mis à jour pour", email, "(sessions existantes fermées).");
} else {
  await prisma.user.create({ data: { email, passwordHash, role: roleArg, name } });
  console.log(`Compte ${roleArg} créé :`, email);
}
const user = await prisma.user.findUnique({ where: { email } });
await prisma.membership.upsert({
  where: { organizationId_userId: { organizationId: orgId, userId: user.id } },
  create: { organizationId: orgId, userId: user.id, role: roleArg },
  update: {},
});
// Il faut au moins un logement pour créer des réservations.
await prisma.$transaction(async (tx) => {
  await tx.$executeRaw`SELECT set_config('app.org_id', ${String(orgId)}, true)`;
  if ((await tx.property.count({ where: { organizationId: orgId } })) === 0) {
    await tx.property.create({ data: { name: "Ma maison" } });
    console.log('Logement par défaut créé : "Ma maison" (renommable dans /proprio/logements).');
  }
});
await prisma.$disconnect();
