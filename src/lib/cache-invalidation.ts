import { revalidatePath, revalidateTag } from "next/cache";
import { placesCache } from "./cache";

/** Clears the in-memory shop cache and triggers Next.js cache revalidation when inside a request. */
export function invalidateShopCaches(): void {
  placesCache.clear();
  try {
    revalidateTag("shops", "max");
    revalidatePath("/");
  } catch {
    // Expected outside a Next.js request context (e.g. CLI scripts or Vitest).
  }
}
