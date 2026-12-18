import type { NextRequest } from "next/server";
import { badRequest, handleRouteError, jsonError, jsonOk, rateLimitGuard } from "@/lib/api-helpers";
import { placeDetail } from "@/lib/places-service";
import { PlaceIdSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

/** GET /api/places/:id  details for one shop */
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const limited = rateLimitGuard(req);
  if (limited) return limited;

  const { id } = await ctx.params;
  const parsedId = PlaceIdSchema.safeParse(id);
  if (!parsedId.success) return badRequest("That shop id is not valid.");

  try {
    const detail = await placeDetail(parsedId.data);
    if (!detail) return jsonError(404, "NOT_FOUND", "That shop could not be found. It may have closed or moved.");
    return jsonOk(detail, 120);
  } catch (error) {
    return handleRouteError(error);
  }
}
