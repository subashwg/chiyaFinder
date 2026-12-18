import type { NextRequest } from "next/server";
import { badRequest, handleRouteError, jsonOk, rateLimitGuard } from "@/lib/api-helpers";
import { nearbyPlaces } from "@/lib/places-service";
import { NearbyQuerySchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

/** GET /api/places/nearby?lat=..&lng=..&radius=2000 */
export async function GET(req: NextRequest) {
  const limited = rateLimitGuard(req);
  if (limited) return limited;

  const parsed = NearbyQuerySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return badRequest("Give a valid lat, lng and radius (100 to 50000 metres).");

  try {
    const { lat, lng, radius } = parsed.data;
    return jsonOk(await nearbyPlaces({ lat, lng }, radius));
  } catch (error) {
    return handleRouteError(error);
  }
}
