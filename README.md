# Webapp de réservation et d'état des lieux (privée)

Espace propriétaire (calendrier, réservations, fiches clients) et page client temporaire
(infos maison, état des lieux d'entrée, questions au propriétaire).

Stack : Next.js 16 (App Router) · Prisma 6 · SQLite · Tailwind 4.

## Démarrer en local

```bash
cp .env.example .env
npm install                 # lance aussi prisma generate
npx prisma db push          # crée la base SQLite
node prisma/guest-seed.mjs  # facultatif : infos maison et inventaire de départ, à compléter
npm run create-owner -- vous@exemple.be "un mot de passe d'au moins 12 caractères"
npm run dev                 # http://localhost:3000
```

`npm run create-owner` sert aussi à changer le mot de passe (et ferme les sessions ouvertes).

## Pages

| Chemin | Rôle |
| --- | --- |
| `/connexion` | Connexion du propriétaire |
| `/proprio` | Calendrier du mois, séjours à venir, « + » sur un jour libre pour réserver |
| `/proprio/reservations` | Liste à venir / passées, création, fiche, modification, suppression |
| `/proprio/clients` | Fiches clients réutilisables (recherche, historique des séjours) |
| `/proprio/maison`, `/proprio/inventaire`, `/proprio/messages` | Contenu de la page client et messages |
| `/s/<jeton>` | Page du client, sans compte, via le lien de sa réservation |

## Discrétion

- `robots.txt` interdit tout, en-tête `X-Robots-Tag: noindex, nofollow…` sur chaque réponse, balise `meta robots` noindex.
- `Referrer-Policy: no-referrer` pour que le jeton du lien client ne fuie pas vers d'autres sites.
- Aucune page publique : `/` renvoie vers l'espace propriétaire, qui exige une connexion.
- Lien client : jeton aléatoire de 32 octets, régénérable depuis la fiche réservation (l'ancien cesse de marcher).

## Règles et hypothèses (à confirmer)

- Un seul compte propriétaire, créé en ligne de commande (pas d'inscription publique).
- Lien client actif de 2 jours avant l'arrivée à 1 jour après le départ, jamais si la réservation est annulée (`lib/access.ts`).
- Deux réservations non annulées ne peuvent pas se chevaucher ; le jour de départ de l'une peut être le jour d'arrivée de l'autre.
- Statuts : confirmée, option, annulée. Les annulées n'apparaissent pas dans le calendrier.
- Une fiche client avec des réservations ne peut pas être supprimée.
- Session propriétaire : 30 jours. 5 essais de connexion ratés bloquent 15 minutes (en mémoire du processus).

## Mise en ligne

Il faut un hébergement Node.js (≥ 20) avec un disque persistant pour le fichier SQLite :
`npm ci && npx prisma db push && npm run build && npm start`.
Définir `DATABASE_URL` (chemin absolu conseillé, hors du dossier déployé) et `APP_URL`.
Sauvegarder régulièrement le fichier `.db`.
