import { Compass } from "lucide-react";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/primitives";

export default function NotFound() {
  return (
    <main id="conteudo" className="mx-auto flex min-h-dvh max-w-md items-center px-6">
      <EmptyState
        icon={<Compass />}
        title="Página não encontrada"
        description="O endereço pode ter mudado, ou você não tem acesso a este conteúdo."
        action={
          <Link href="/" className={buttonClasses("outline")}>
            Voltar ao início
          </Link>
        }
      />
    </main>
  );
}
