import { ROLE_LABELS } from "@mentor-radar/shared";
import { LogOut } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { signOutAction } from "@/app/actions/auth";
import { buttonClasses } from "@/components/ui/button";
import { Avatar } from "@/components/ui/primitives";
import { HOME_BY_ROLE } from "@/lib/session";
import type { Actor } from "@/lib/services/context";
import { Logo } from "./logo";
import { BottomNav, SideNav } from "./nav";
import { ThemeToggle } from "./theme-toggle";

export function AppShell({ actor, children }: { actor: Actor; children: ReactNode }) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-card px-4 py-5 lg:flex">
        <Link href={HOME_BY_ROLE[actor.role]} className="mb-8 px-2">
          <Logo />
        </Link>
        <p className="mb-2 px-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {ROLE_LABELS[actor.role]}
        </p>
        <SideNav role={actor.role} />
        <div className="mt-auto space-y-3 border-t pt-4">
          <div className="flex items-center gap-3 px-2">
            <Avatar name={actor.name} />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{actor.name}</p>
              <p className="truncate text-xs text-muted-foreground">{actor.email}</p>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <ThemeToggle />
            <form action={signOutAction}>
              <button type="submit" className={buttonClasses("ghost", "sm")}>
                <LogOut aria-hidden /> Sair
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-card/90 px-4 backdrop-blur lg:hidden">
          <Link href={HOME_BY_ROLE[actor.role]}>
            <Logo />
          </Link>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <form action={signOutAction}>
              <button type="submit" className={buttonClasses("ghost", "icon")} aria-label="Sair">
                <LogOut aria-hidden />
              </button>
            </form>
          </div>
        </header>
        <main
          id="conteudo"
          className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:pt-10 lg:pb-12"
        >
          {children}
        </main>
      </div>
      <BottomNav role={actor.role} />
    </div>
  );
}
