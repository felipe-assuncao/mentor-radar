/** Liveness probe: o processo está de pé. Não toca no banco (não queremos reiniciar pods por causa do banco). */
export function GET() {
  return Response.json({ status: "ok", uptime: Math.round(process.uptime()) });
}
