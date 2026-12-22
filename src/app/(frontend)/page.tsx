import { ChiyaApp } from "@/components/ChiyaApp";
import { RADIUS, TOWN } from "@/lib/config";
import { searchPlaces } from "@/lib/places-service";

export const dynamic = "force-dynamic";

export default async function Page() {
  const initialTownData = await searchPlaces({ q: "", area: TOWN.name, radiusM: RADIUS.default }).catch(() => null);
  return <ChiyaApp initialTownData={initialTownData} />;
}
