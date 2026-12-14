import { randomBytes } from "crypto";

/** Jeton aléatoire de 32 octets, encodé en base64url (43 caractères). */
export function newToken(): string {
  return randomBytes(32).toString("base64url");
}
