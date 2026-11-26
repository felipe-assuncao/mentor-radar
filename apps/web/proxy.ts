import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Checagem otimista (só olha se o cookie de sessão existe) para redirecionar rápido ao login.
 * A validação de verdade — sessão válida e papel correto — acontece no servidor, em cada página e rota.
 */
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    const url = new URL("/login", request.url);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/aluno/:path*", "/mentor/:path*", "/coordenacao/:path*"],
};
