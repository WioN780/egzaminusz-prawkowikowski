"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { track } from "@/lib/events";

export type AuthState = { error?: string };

export async function register(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!name) return { error: "Podaj imię." };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Podaj poprawny adres e-mail." };
  if (password.length < 8) return { error: "Hasło musi mieć co najmniej 8 znaków." };
  if (await prisma.user.findUnique({ where: { email } }))
    return { error: "Konto z tym adresem e-mail już istnieje." };

  const user = await prisma.user.create({
    data: { name, email, passwordHash: await hashPassword(password) },
  });
  track("user.registered", { userId: user.id }, user.id);
  await createSession(user.id);
  redirect("/panel");
}

export async function login(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash)))
    return { error: "Nieprawidłowy e-mail lub hasło." };
  track("user.logged_in", {}, user.id);
  await createSession(user.id);
  redirect("/panel");
}

export async function logout() {
  await destroySession();
  redirect("/");
}
