import { redirect } from "next/navigation";
import { getUser, homeFor } from "@/lib/auth";

// Pas de page publique : la racine envoie vers l'espace de l'utilisateur, ou vers /connexion.
export default async function Home() {
  const user = await getUser();
  redirect(user ? homeFor(user) : "/connexion");
}
