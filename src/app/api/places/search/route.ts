import type { NextRequest } from "next/server";
import { badRequest, handleRouteError, jsonOk, rateLimitGuard } from "@/lib/api-helpers";
import { searchPlaces } from "@/lib/places-service";
import { SearchQuerySchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

/** GET /api/places/search?q=masala&lat=..&lng=..&radius=2000  or  ?q=masala&area=Kathmandu */
export async function GET(req: NextRequest) {
  const limited = rateLimitGuard(req);
  if (limited) return limited;

  const parsed = SearchQuerySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return badRequest("Check the search text (up to 80 characters) and the location.");

  try {
    const { q, area, lat, lng, radius } = parsed.data;
    const origin = lat !== undefined && lng !== undefined ? { lat, lng } : undefined;
    return jsonOk(await searchPlaces({ q, area, origin, radiusM: radius }));
  } catch (error) {
    return handleRouteError(error);
  }
}
