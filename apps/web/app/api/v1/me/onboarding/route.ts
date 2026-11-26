import { onboardingInput } from "@mentor-radar/shared";
import { apiRoute, parseJson } from "@/lib/http";
import { completeOnboarding } from "@/lib/services/students";

export const POST = apiRoute(
  async ({ req, ctx }) => completeOnboarding(ctx, await parseJson(req, onboardingInput)),
  { roles: ["student"] },
);
