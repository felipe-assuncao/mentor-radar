import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const description =
  "Acompanhamento inteligente de mentoria para ENEM e vestibulares: radar de risco de desistência, briefing pré-mentoria com IA e planos semanais.";

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: { default: "Mentor Radar", template: "%s · Mentor Radar" },
  description,
  applicationName: "Mentor Radar",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Mentor Radar",
    title: "Mentor Radar — nenhum aluno passa despercebido",
    description,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "Mentor Radar — nenhum aluno passa despercebido",
    description,
  },
  // Instalado na tela inicial do iPhone, abre como app (sem a barra do Safari).
  appleWebApp: { capable: true, title: "Mentor Radar", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f9fb" },
    { media: "(prefers-color-scheme: dark)", color: "#151a22" },
  ],
};

// Aplica o tema antes da primeira pintura (evita "piscar" claro → escuro).
const themeScript = `(() => {
  try {
    const stored = localStorage.getItem("theme");
    const dark = stored ? stored === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.classList.toggle("dark", dark);
  } catch {}
})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh font-sans antialiased">
        <a
          href="#conteudo"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
        >
          Pular para o conteúdo
        </a>
        {children}
      </body>
    </html>
  );
}
