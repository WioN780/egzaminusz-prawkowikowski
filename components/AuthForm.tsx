"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { AuthState } from "@/lib/actions/auth";

type Props = {
  title: string;
  subtitle: string;
  action: (prev: AuthState, fd: FormData) => Promise<AuthState>;
  submitLabel: string;
  withName?: boolean;
  footer: { text: string; href: string; linkLabel: string };
};

export default function AuthForm({ title, subtitle, action, submitLabel, withName, footer }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <Link href="/" className="mb-8 flex items-center justify-center gap-2 font-bold text-slate-900">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-600 text-white font-black">eP</span>
        <span className="text-lg">egzaminusz</span>
      </Link>
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-xl font-bold">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
        <form action={formAction} className="mt-6 space-y-4">
          {withName && (
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Imię</span>
              <input name="name" required autoComplete="given-name" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
            </label>
          )}
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">E-mail</span>
            <input name="email" type="email" required autoComplete="email" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Hasło</span>
            <input name="password" type="password" required minLength={withName ? 8 : undefined} autoComplete={withName ? "new-password" : "current-password"} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
          </label>
          {state.error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
          )}
          <button disabled={pending} className="w-full rounded-lg bg-brand-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-60">
            {pending ? "Chwila…" : submitLabel}
          </button>
        </form>
      </div>
      <p className="mt-4 text-center text-sm text-slate-500">
        {footer.text}{" "}
        <Link href={footer.href} className="font-medium text-brand-600 hover:underline">{footer.linkLabel}</Link>
      </p>
    </div>
  );
}
