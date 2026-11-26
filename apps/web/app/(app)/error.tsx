"use client";

import { RefreshCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/primitives";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <EmptyState
      icon={<TriangleAlert />}
      title="Não foi possível carregar esta página"
      description={
        error.digest
          ? `Tente novamente em instantes. Se persistir, informe o código ${error.digest} ao suporte.`
          : "Tente novamente em instantes."
      }
      action={
        <Button variant="outline" onClick={reset}>
          <RefreshCw aria-hidden /> Tentar de novo
        </Button>
      }
    />
  );
}
