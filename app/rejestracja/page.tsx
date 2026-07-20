import AuthForm from "@/components/AuthForm";
import { register } from "@/lib/actions/auth";

export const metadata = { title: "Rejestracja" };

export default function RegisterPage() {
  return (
    <AuthForm
      title="Załóż darmowe konto"
      subtitle="Śledź postępy, wykrywaj słabe punkty i przygotuj się na 68/74."
      action={register}
      submitLabel="Zarejestruj się"
      withName
      footer={{ text: "Masz już konto?", href: "/logowanie", linkLabel: "Zaloguj się" }}
    />
  );
}
