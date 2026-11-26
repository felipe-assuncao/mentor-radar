"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input } from "@/components/ui/primitives";
import { authClient } from "@/lib/auth-client";

export function CredentialsForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    setError(null);
    setLoading(true);
    const result =
      mode === "login"
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({
            email,
            password,
            name: String(data.get("name") ?? "").trim(),
          });
    setLoading(false);
    if (result.error) {
      setError(
        result.error.status === 401 || result.error.code === "INVALID_EMAIL_OR_PASSWORD"
          ? "E-mail ou senha incorretos."
          : result.error.code === "USER_ALREADY_EXISTS" ||
              result.error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"
            ? "Já existe uma conta com este e-mail."
            : (result.error.message ?? "Não foi possível continuar."),
      );
      return;
    }
    router.replace(mode === "signup" ? "/aluno/onboarding" : "/");
    router.refresh();
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate={false}>
      {mode === "signup" && (
        <Field label="Nome completo" htmlFor="name">
          <Input id="name" name="name" autoComplete="name" required minLength={3} />
        </Field>
      )}
      <Field label="E-mail" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field
        label="Senha"
        htmlFor="password"
        hint={mode === "signup" ? "Mínimo de 8 caracteres" : undefined}
      >
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          required
          minLength={8}
        />
      </Field>
      {error && <FormMessage tone="error">{error}</FormMessage>}
      <Button type="submit" className="w-full" loading={loading}>
        {mode === "login" ? "Entrar" : "Criar conta de aluno"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {mode === "login" ? (
          <>
            Ainda não tem conta?{" "}
            <Link href="/cadastro" className="font-medium text-primary hover:underline">
              Cadastre-se como aluno
            </Link>
          </>
        ) : (
          <>
            Já tem conta?{" "}
            <Link href="/login" className="font-medium text-primary hover:underline">
              Entrar
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
