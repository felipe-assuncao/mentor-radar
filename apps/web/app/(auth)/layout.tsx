import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-6 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link href="/">
            <Logo />
          </Link>
          <ThemeToggle />
        </div>
        <main
          id="conteudo"
          className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10"
        >
          {children}
        </main>
      </div>
      <aside className="relative hidden overflow-hidden bg-primary text-primary-foreground lg:flex lg:flex-col lg:justify-end lg:p-12">
        <RadarArt />
        <div className="relative max-w-md space-y-4">
          <p className="text-sm font-medium tracking-wide uppercase opacity-80">
            Mentoria que escala
          </p>
          <p className="text-3xl leading-tight font-semibold">
            Cada aluno acompanhado de perto — mesmo quando o mentor tem quarenta.
          </p>
          <p className="opacity-80">
            Sinais de desistência detectados antes, encontros preparados em segundos e planos de
            estudo que se adaptam aos pontos fracos.
          </p>
        </div>
      </aside>
    </div>
  );
}

function RadarArt() {
  return (
    <svg
      viewBox="0 0 400 400"
      className="absolute -top-24 -right-24 size-[560px] opacity-25"
      aria-hidden
    >
      {[60, 110, 160, 200].map((r) => (
        <circle
          key={r}
          cx="200"
          cy="200"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
        />
      ))}
      <line x1="200" y1="0" x2="200" y2="400" stroke="currentColor" strokeWidth="0.8" />
      <line x1="0" y1="200" x2="400" y2="200" stroke="currentColor" strokeWidth="0.8" />
      <path d="M200 200 L340 60 A200 200 0 0 1 400 200 Z" fill="currentColor" opacity="0.35" />
      {[
        [280, 120],
        [150, 260],
        [310, 250],
        [120, 140],
        [240, 320],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="6" fill="currentColor" />
      ))}
    </svg>
  );
}
