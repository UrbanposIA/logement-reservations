// Crée le compte propriétaire, ou change son mot de passe s'il existe déjà.
// Usage : npm run create-owner -- adresse@exemple.be "mot de passe d'au moins 12 caractères"
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const [emailArg, password] = process.argv.slice(2);
if (!emailArg || !password) {
  console.error('Usage : npm run create-owner -- adresse@exemple.be "mot de passe"');
  process.exit(1);
}
if (password.length < 12) {
  console.error("Le mot de passe doit faire au moins 12 caractères.");
  process.exit(1);
}
const email = emailArg.trim().toLowerCase();
const prisma = new PrismaClient();
const passwordHash = await bcrypt.hash(password, 12);
const existing = await prisma.owner.findUnique({ where: { email } });
if (existing) {
  await prisma.owner.update({ where: { id: existing.id }, data: { passwordHash } });
  await prisma.session.deleteMany({ where: { ownerId: existing.id } });
  console.log("Mot de passe mis à jour pour", email, "(sessions existantes fermées).");
} else {
  await prisma.owner.create({ data: { email, passwordHash } });
  console.log("Compte propriétaire créé :", email);
}
await prisma.$disconnect();
