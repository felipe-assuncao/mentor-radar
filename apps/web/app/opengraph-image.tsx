import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

// Prévia que aparece ao colar o link no WhatsApp, LinkedIn, Slack ou e-mail.
// Gerada no build (estática), com as cores do tema escuro.
export const alt = "Mentor Radar: radar de risco de desistência para mentorias de ENEM";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const C = {
  bg: "#0a0f15",
  card: "#121922",
  border: "#232c38",
  text: "#eef2f6",
  muted: "#93a0b0",
  primary: "#1ab6a7",
  onPrimary: "#062421",
};

const ROWS = [
  { name: "Sofia L.", reason: "Sem check-in há 9 dias", label: "Em risco · 73", color: "#f87171" },
  {
    name: "Rafael R.",
    reason: "Matemática caiu 55 pontos",
    label: "Atenção · 41",
    color: "#fbbf24",
  },
  { name: "Ana B.", reason: "Plano da semana em dia", label: "Estável · 12", color: "#34d399" },
];

function RadarMark({ size: s }: { size: number }) {
  return (
    <svg width={s} height={s} viewBox="0 0 32 32">
      <rect width="32" height="32" rx="9" fill={C.primary} />
      <circle
        cx="16"
        cy="16"
        r="9"
        fill="none"
        stroke={C.onPrimary}
        strokeOpacity="0.4"
        strokeWidth="1.5"
      />
      <circle
        cx="16"
        cy="16"
        r="4.5"
        fill="none"
        stroke={C.onPrimary}
        strokeOpacity="0.7"
        strokeWidth="1.5"
      />
      <path d="M16 16 L24 9" stroke={C.onPrimary} strokeWidth="2" strokeLinecap="round" />
      <circle cx="21.5" cy="19.5" r="1.8" fill={C.onPrimary} />
    </svg>
  );
}

// Mesma fonte do site (Geist), do pacote `geist`. O monorepo usa node_modules "achatado",
// então o pacote pode estar no app ou na raiz. Sem o arquivo, cai na fonte padrão do next/og.
async function loadFonts() {
  for (const base of [process.cwd(), join(process.cwd(), "../..")]) {
    const dir = join(base, "node_modules/geist/dist/fonts/geist-sans");
    try {
      const [regular, semibold] = await Promise.all([
        readFile(join(dir, "Geist-Regular.ttf")),
        readFile(join(dir, "Geist-SemiBold.ttf")),
      ]);
      return [
        { name: "Geist", data: regular, weight: 400 as const, style: "normal" as const },
        { name: "Geist", data: semibold, weight: 600 as const, style: "normal" as const },
      ];
    } catch {
      // tenta o próximo lugar
    }
  }
  return undefined;
}

export default async function OpengraphImage() {
  const fonts = await loadFonts();
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: C.bg,
        color: C.text,
        fontFamily: "Geist",
        padding: "64px 72px",
        gap: 56,
        alignItems: "center",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 28 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <RadarMark size={56} />
          <span style={{ fontSize: 34, fontWeight: 600 }}>Mentor Radar</span>
        </div>
        <div style={{ display: "flex", fontSize: 52, fontWeight: 600, lineHeight: 1.12 }}>
          Nenhum aluno passa despercebido.
        </div>
        <div style={{ display: "flex", fontSize: 26, color: C.muted, lineHeight: 1.4 }}>
          Radar de risco de desistência, briefing pré-mentoria com IA e plano semanal para mentorias
          de ENEM.
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: 440,
          background: C.card,
          border: `2px solid ${C.border}`,
          borderRadius: 24,
          padding: 28,
          gap: 18,
        }}
      >
        <div style={{ display: "flex", fontSize: 22, color: C.muted }}>Radar de alunos</div>
        {ROWS.map((row) => (
          <div
            key={row.name}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 8,
              padding: "16px 18px",
              borderRadius: 16,
              border: `2px solid ${C.border}`,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 24, fontWeight: 600 }}>{row.name}</span>
              <span
                style={{
                  fontSize: 18,
                  fontWeight: 600,
                  color: row.color,
                  border: `2px solid ${row.color}`,
                  borderRadius: 999,
                  padding: "4px 12px",
                }}
              >
                {row.label}
              </span>
            </div>
            <span style={{ fontSize: 20, color: C.muted }}>{row.reason}</span>
          </div>
        ))}
      </div>
    </div>,
    { ...size, fonts },
  );
}
