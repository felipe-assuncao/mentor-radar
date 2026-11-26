"use client";

import { Moon, Sun } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";

export function ThemeToggle() {
  const toggle = () => {
    const dark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("theme", dark ? "dark" : "light");
    } catch {
      // modo privado: segue sem persistir
    }
  };
  return (
    <button
      type="button"
      onClick={toggle}
      className={buttonClasses("ghost", "icon")}
      aria-label="Alternar tema claro/escuro"
    >
      <Sun className="hidden dark:block" aria-hidden />
      <Moon className="block dark:hidden" aria-hidden />
    </button>
  );
}
