"use client";

import { useActionState } from "react";
import { createAccount, resetPassword, type FormState } from "../actions";

export function AccountForm({ role }: { role: "proprietaire" | "menage" }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createAccount, {});
  const v = state.values ?? {};
  return (
    <form key={state.n ?? 0} action={action} className="grid gap-3 sm:grid-cols-3">
      <input type="hidden" name="role" value={role} />
      <div>
        <label className="label">Nom</label>
        <input name="name" defaultValue={v.name} className="input" autoComplete="off" />
      </div>
      <div>
        <label className="label">E-mail *</label>
        <input name="email" type="email" required defaultValue={v.email} className="input" autoComplete="off" />
      </div>
      <div>
        <label className="label">Mot de passe * (12 caractères min.)</label>
        <input name="password" type="text" required minLength={12} className="input font-mono" autoComplete="new-password" />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
        <button disabled={pending} className="btn-primary">
          {role === "proprietaire" ? "Créer le compte propriétaire" : "Créer le compte ménage"}
        </button>
        {state.error && <p className="text-sm text-red-700">{state.error}</p>}
        {state.n && !state.error && <p className="text-sm text-teal-700">Compte créé. Transmettez l&apos;e-mail et le mot de passe à la personne.</p>}
      </div>
    </form>
  );
}

export function ResetPasswordForm({ userId }: { userId: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(resetPassword, {});
  return (
    <form key={state.n ?? 0} action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="userId" value={userId} />
      <input name="password" type="text" minLength={12} required placeholder="Nouveau mot de passe" className="input max-w-56 font-mono" autoComplete="new-password" />
      <button disabled={pending} className="btn-secondary">Changer</button>
      {state.error && <span className="text-sm text-red-700">{state.error}</span>}
      {state.values?.ok && <span className="text-sm text-teal-700">Mot de passe changé.</span>}
    </form>
  );
}
