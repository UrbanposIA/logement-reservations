// Contenu de départ pour les infos maison et l'inventaire.
// N'insère rien si les tables contiennent déjà des données.
// Usage : node prisma/guest-seed.mjs
// Les passages entre crochets sont à compléter par le propriétaire dans /proprio/maison.
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

const sections = [
  ["🔑", "Arrivée", `Arrivée à partir de [16 h].

- Les clés se trouvent [dans la boîte à clés à gauche de la porte, code envoyé la veille].
- Le compteur électrique et le disjoncteur sont [dans le placard de l'entrée].
- Merci de faire l'état des lieux d'entrée ci-dessous dans les 24 heures.`],
  ["📶", "Wi-Fi", `Réseau : [nom du réseau]
Mot de passe : [mot de passe]`],
  ["🏊", "Piscine", `La piscine est ouverte de [9 h à 21 h].

- Les enfants doivent toujours être accompagnés d'un adulte.
- Douche obligatoire avant la baignade, pas de verre autour du bassin.
- Merci de remettre la bâche / le volet [en fin de journée].
- Ne touchez pas aux réglages du local technique. En cas de souci (eau trouble, alarme), écrivez-nous.`],
  ["🍳", "Cuisine", `- Plaques : [induction, utilisez des casseroles adaptées].
- Lave-vaisselle : pastilles [sous l'évier], programme [Eco].
- Poubelles : tri [jaune = emballages, vert = verre], conteneurs [au bout de l'allée].
- Café : machine [type], capsules disponibles [dans le tiroir de gauche].`],
  ["🧺", "Linge et ménage", `Les draps et serviettes sont fournis. Aspirateur et produits d'entretien : [cellier].`],
  ["🚪", "Départ", `Départ avant [10 h].

- Vider le réfrigérateur et sortir les poubelles.
- Lancer le lave-vaisselle.
- Fermer fenêtres, volets et portes, éteindre la climatisation.
- Remettre les clés [dans la boîte à clés].`],
  ["☎️", "Urgences", `Urgences : 112
Médecin de garde : [numéro]
Pharmacie la plus proche : [adresse]
Pour tout le reste, utilisez le bouton « Une question ? » en bas de cette page.`],
];

const inventory = {
  Vaisselle: [["Assiettes plates", 8], ["Assiettes creuses", 8], ["Assiettes à dessert", 8], ["Bols", 8], ["Verres à eau", 8], ["Verres à vin", 8], ["Tasses à café", 8], ["Saladier", 2], ["Plat de service", 2]],
  Couverts: [["Fourchettes", 8], ["Couteaux", 8], ["Cuillères à soupe", 8], ["Petites cuillères", 8], ["Couverts de service", 1]],
  "Ustensiles de cuisine": [["Casseroles", 3], ["Poêles", 2], ["Faitout", 1], ["Couteau de cuisine", 2], ["Planche à découper", 2], ["Passoire", 1], ["Louche", 1], ["Spatule", 2], ["Ouvre-boîte / tire-bouchon", 1], ["Plat à four", 1]],
  "Électroménager": [["Cafetière", 1], ["Bouilloire", 1], ["Grille-pain", 1], ["Micro-ondes", 1], ["Lave-vaisselle", 1]],
  Linge: [["Draps (jeux)", 4], ["Serviettes de bain", 8], ["Torchons", 4]],
  "Extérieur et piscine": [["Transats", 4], ["Parasol", 1], ["Table de jardin", 1], ["Chaises de jardin", 8], ["Barbecue", 1]],
};

async function main() {
  // Contenu de départ pour le premier logement (créé s'il n'existe pas).
  const property = (await prisma.property.findFirst({ orderBy: { id: "asc" } })) ?? (await prisma.property.create({ data: { name: "Ma maison" } }));
  const propertyId = property.id;
  if ((await prisma.houseInfoSection.count({ where: { propertyId } })) === 0) {
    await prisma.houseInfoSection.createMany({
      data: sections.map(([icon, title, body], i) => ({ propertyId, icon, title, body, order: (i + 1) * 10 })),
    });
    console.log(`${sections.length} sections ajoutées.`);
  } else console.log("Infos maison déjà présentes, rien ajouté.");

  if ((await prisma.inventoryItem.count({ where: { propertyId } })) === 0) {
    const data = Object.entries(inventory).flatMap(([category, items]) =>
      items.map(([name, expectedQty], i) => ({ propertyId, category, name, expectedQty, order: (i + 1) * 10 })),
    );
    await prisma.inventoryItem.createMany({ data });
    console.log(`${data.length} éléments d'inventaire ajoutés.`);
  } else console.log("Inventaire déjà présent, rien ajouté.");
}

main().finally(() => prisma.$disconnect());
