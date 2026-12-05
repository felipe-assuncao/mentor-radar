import type { MetadataRoute } from "next";

/**
 * Permite "instalar" o site na tela inicial do celular (Android: menu → Instalar app;
 * iPhone: Compartilhar → Adicionar à Tela de Início). Abre em tela cheia, sem a barra do navegador.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mentor Radar",
    short_name: "Mentor Radar",
    description:
      "Radar de risco de desistência, briefing pré-mentoria com IA e plano semanal para mentorias de ENEM.",
    lang: "pt-BR",
    // Logado, /login leva direto para a área do perfil; deslogado, mostra os botões do demo.
    start_url: "/login",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f8fafc",
    theme_color: "#007e71",
    categories: ["education", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
