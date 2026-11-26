import { getDb } from "@mentor-radar/db";
import { sql } from "drizzle-orm";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

/** Readiness probe: só recebe tráfego quando consegue falar com o banco. */
export async function GET() {
  const started = Date.now();
  try {
    await getDb().execute(sql`select 1`);
    return Response.json({ status: "ready", db: "ok", ms: Date.now() - started });
  } catch (error) {
    logger.warn({ err: error }, "readiness falhou");
    return Response.json({ status: "unavailable", db: "error" }, { status: 503 });
  }
}
