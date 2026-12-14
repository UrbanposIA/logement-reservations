import { redirect } from "next/navigation";

// Pas de page publique : la racine envoie vers l'espace propriétaire
// (qui renvoie lui-même vers /connexion si besoin).
export default function Home() {
  redirect("/proprio");
}
