import AuthForm from "@/components/AuthForm";
import { login } from "@/lib/actions/auth";

export const metadata = { title: "Logowanie" };

export default function LoginPage() {
  return (
    <AuthForm
      title="Zaloguj się"
      subtitle="Wróć do nauki — Twoje postępy czekają."
      action={login}
      submitLabel="Zaloguj się"
      footer={{ text: "Nie masz konta?", href: "/rejestracja", linkLabel: "Zarejestruj się" }}
    />
  );
}
