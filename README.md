# Webapp de réservation et d'état des lieux (privée)

Espace propriétaire (calendrier, réservations, fiches clients) et page client temporaire
(infos maison, état des lieux d'entrée, questions au propriétaire).

Stack : Next.js 16 (App Router) · Prisma 6 · Postgres (Supabase en ligne) · Tailwind 4. Hébergement prévu : Vercel.

## Démarrer en local

```bash
cp .env.example .env        # puis adapter DATABASE_URL / DIRECT_URL à votre Postgres
npm install                 # lance aussi prisma generate
npx prisma db push          # crée les tables
npm run create-user -- vous@exemple.be "un mot de passe d'au moins 12 caractères"
node prisma/guest-seed.mjs  # facultatif : infos maison et inventaire de départ, à compléter
npm run dev                 # http://localhost:3000
```

`npm run create-user` crée le compte propriétaire (et un premier logement « Ma maison »), ou change un mot de passe
(les sessions ouvertes sont fermées). Pour un compte ménage : ajouter `menage "Prénom"` à la fin, ou passer par
`/proprio/equipe`.

## Pages

| Chemin | Rôle |
| --- | --- |
| `/connexion` | Connexion (propriétaire et ménage) |
| `/proprio` | Calendrier du mois, séjours à venir, « + » sur un jour libre pour réserver |
| `/proprio/reservations` | Liste à venir / passées, création, fiche, modification, suppression |
| `/proprio/clients` | Fiches clients réutilisables (recherche, historique des séjours) |
| `/proprio/maison`, `/proprio/inventaire`, `/proprio/messages` | Contenu de la page client et messages |
| `/proprio/logements` | Logements (chacun a son calendrier, ses infos et son inventaire) |
| `/proprio/equipe` | Comptes ménage : créer, désactiver, changer le mot de passe |
| `/menage` | Espace ménage : départs à venir, état des lieux de sortie |
| `/s/<jeton>` | Page du client, sans compte, via le lien de sa réservation |

## Discrétion

- `robots.txt` interdit tout, en-tête `X-Robots-Tag: noindex, nofollow…` sur chaque réponse, balise `meta robots` noindex.
- `Referrer-Policy: no-referrer` pour que le jeton du lien client ne fuie pas vers d'autres sites.
- Aucune page publique : `/` renvoie vers l'espace propriétaire, qui exige une connexion.
- Lien client : jeton aléatoire de 32 octets, régénérable depuis la fiche réservation (l'ancien cesse de marcher).

## Règles et hypothèses (à confirmer)

- Comptes créés en ligne de commande ou par le propriétaire (pas d'inscription publique). Rôles : propriétaire, ménage.
- Le ménage voit seulement les départs (nom de famille, logement, nombre de personnes), pas les clients, prix ni messages.
- Lien client actif de 2 jours avant l'arrivée à 1 jour après le départ, jamais si la réservation est annulée (`lib/access.ts`).
- Dans un même logement, deux réservations non annulées ne peuvent pas se chevaucher ; le jour de départ de l'une peut être le jour d'arrivée de l'autre.
- Statuts : confirmée, option, annulée. Les annulées n'apparaissent pas dans le calendrier.
- Une fiche client avec des réservations ne peut pas être supprimée.
- Session propriétaire : 30 jours. 5 essais de connexion ratés bloquent 15 minutes (en mémoire du processus).

## Mise en ligne (Vercel + Supabase)

1. Supabase : créer un projet (région UE), puis un bucket Storage **privé** nommé `photos`.
2. Vercel : importer le dépôt, et définir les variables `DATABASE_URL`, `DIRECT_URL`, `APP_URL`,
   `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (voir `.env.example`), et pour les alertes sur téléphone
   `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (clés créées avec `npx web-push generate-vapid-keys`).
3. Depuis votre machine, avec `DATABASE_URL`/`DIRECT_URL` de Supabase : `npx prisma db push`,
   puis `npm run create-user -- …` et, si voulu, `node prisma/guest-seed.mjs`.
4. Vercel → Settings → Deployment Protection : laisser la protection sur les URL de prévisualisation.

Sécurité Supabase : RLS activé sur toutes les tables sans aucune règle, donc rien n'est lisible avec la clé publique ;
l'appli passe par Prisma (rôle postgres) et la clé service_role, côté serveur uniquement.

App installable et alertes : manifeste `public/app.webmanifest` (espace propriétaire et ménage) et un manifeste par
séjour (`/s/[token]/manifest.webmanifest`, l'app du client s'ouvre sur son lien). Service worker `public/sw.js` (alertes
uniquement, pas de cache). Alertes push dans `lib/push.ts`, réglées par les cases de Paramètres → Notifications.
Sur iPhone, les alertes ne fonctionnent que dans l'app installée sur l'écran d'accueil (iOS 16.4 ou plus).

Les photos sont compressées dans le navigateur avant envoi (Vercel limite une requête à 4,5 Mo).
