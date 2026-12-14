"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { clearFailures, createSession, destroySession, isRateLimited, recordFailure, verifyCredentials } from "@/lib/auth";

export type LoginState = { error?: string; email?: string; n?: number };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  const key = `${ip}|${email}`;

  if (isRateLimited(key)) {
    return { error: "Trop de tentatives. Réessayez dans 15 minutes.", email, n: Date.now() };
  }
  const user = email && password ? await verifyCredentials(email, password) : null;
  if (!user) {
    recordFailure(key);
    return { error: "E-mail ou mot de passe incorrect.", email, n: Date.now() };
  }
  clearFailures(key);
  await createSession(user.id);
  redirect(user.role === "menage" ? "/menage" : "/proprio");
}

export async function logout() {
  await destroySession();
  redirect("/connexion");
}
