"use client";

import type { Role } from "@mentor-radar/shared";
import {
  CalendarCheck,
  ClipboardList,
  House,
  LayoutDashboard,
  NotebookPen,
  Radar,
  Shuffle,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface NavItem {
  href: Route;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
}

export const NAV: Record<Role, NavItem[]> = {
  student: [
    { href: "/aluno", label: "Início", icon: House, exact: true },
    { href: "/aluno/checkin", label: "Check-in", icon: CalendarCheck },
    { href: "/aluno/plano", label: "Plano da semana", icon: ClipboardList },
    { href: "/aluno/simulados", label: "Simulados", icon: NotebookPen },
  ],
  mentor: [{ href: "/mentor", label: "Radar de alunos", icon: Radar }],
  admin: [
    { href: "/coordenacao", label: "Visão geral", icon: LayoutDashboard, exact: true },
    { href: "/coordenacao/radar", label: "Radar geral", icon: Radar },
    { href: "/coordenacao/mentores", label: "Mentores", icon: Users },
    { href: "/coordenacao/distribuicao", label: "Distribuição", icon: Shuffle },
  ],
};

function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function SideNav({ role }: { role: Role }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Navegação principal" className="flex flex-col gap-1">
      {NAV[role].map((item) => {
        const active =
          isActive(pathname, item) || (role === "mentor" && pathname.startsWith("/mentor/alunos"));
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <item.icon className="size-4" aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Barra inferior no celular (o aluno usa muito pelo telefone). */
export function BottomNav({ role }: { role: Role }) {
  const pathname = usePathname();
  const items = NAV[role];
  if (items.length < 2) return null;
  return (
    <nav
      aria-label="Navegação"
      className="fixed inset-x-0 bottom-0 z-30 grid border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((item) => {
        const active = isActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex flex-col items-center gap-1 py-2 text-[11px] font-medium",
              active ? "text-primary" : "text-muted-foreground",
            )}
          >
            <item.icon className="size-5" aria-hidden />
            <span className="truncate px-1">{item.label.replace(" da semana", "")}</span>
          </Link>
        );
      })}
    </nav>
  );
}
