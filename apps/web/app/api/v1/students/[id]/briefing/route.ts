import { createBriefingStream } from "@/lib/ai/service";
import { apiRoute } from "@/lib/http";
import { aiRateLimiter } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Briefing pré-mentoria em streaming (text/markdown). `?force=1` ignora o cache. */
export const POST = apiRoute<{ id: string }>(
  async ({ req, ctx, params }) => {
    aiRateLimiter().consume(`${ctx.actor.userId}:briefing`);
    const { stream, source } = await createBriefingStream(ctx, params.id, {
      force: req.nextUrl.searchParams.get("force") === "1",
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Briefing-Source": source,
      },
    });
  },
  { roles: ["mentor", "admin"] },
);
