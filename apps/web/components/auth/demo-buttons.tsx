"use client";

import type { Role } from "@mentor-radar/shared";
import { GraduationCap, LayoutDashboard, Radar } from "lucide-react";
import { useState, useTransition } from "react";
import { demoLoginAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/primitives";

const OPTIONS: { role: Role; label: string; description: string; icon: typeof Radar }[] = [
  {
    role: "student",
    label: "Entrar como Aluno",
    description: "Check-in, plano da semana e evolução",
    icon: GraduationCap,
  },
  {
    role: "mentor",
    label: "Entrar como Mentor",
    description: "Radar de risco e briefing com IA",
    icon: Radar,
  },
  {
    role: "admin",
    label: "Entrar como Coordenação",
    description: "Visão da operação e distribuição",
    icon: LayoutDashboard,
  },
];

export function DemoButtons() {
  const [pending, startTransition] = useTransition();
  const [active, setActive] = useState<Role | null>(null);
  const [error, setError] = useState<string | null>(null);

  const login = (role: Role) => {
    setActive(role);
    setError(null);
    startTransition(async () => {
      const result = await demoLoginAction(role);
      if (result?.error) {
        setError(result.error);
        setActive(null);
      }
    });
  };

  return (
    <div className="space-y-3">
      {OPTIONS.map(({ role, label, description, icon: Icon }) => (
        <Button
          key={role}
          type="button"
          variant="outline"
          className="h-auto w-full justify-start gap-3 px-4 py-3 text-left"
          onClick={() => login(role)}
          loading={pending && active === role}
          disabled={pending}
          data-testid={`demo-${role}`}
        >
          {!(pending && active === role) && (
            <span className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Icon aria-hidden />
            </span>
          )}
          <span className="flex flex-col">
            <span className="font-medium">{label}</span>
            <span className="text-xs font-normal text-muted-foreground">{description}</span>
          </span>
        </Button>
      ))}
      {error && <FormMessage tone="error">{error}</FormMessage>}
    </div>
  );
}
