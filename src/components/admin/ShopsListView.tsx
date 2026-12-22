import type { ListViewServerProps } from "payload";
import { computeShopCompleteness } from "@/lib/shopCompleteness";
import { ShopsListClient, type ShopListItem } from "./ShopsListClient";

function formatUpdated(iso: unknown): string {
  if (typeof iso !== "string") return "";
  try {
    return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
  } catch {
    return "";
  }
}

export async function ShopsListView(props: ListViewServerProps & { initPageResult?: { req?: unknown } }) {
  const { payload, user, initPageResult } = props;
  const req = initPageResult?.req as Parameters<typeof payload.find>[0]["req"];
  if (!payload) return null;

  const [shopsRes, areasRes] = await Promise.all([
    payload.find({
      collection: "shops",
      req,
      user,
      overrideAccess: false,
      draft: true,
      select: {
        name: true,
        type: true,
        area: true,
        latitude: true,
        longitude: true,
        googleMapsLink: true,
        openingHours: true,
        photos: true,
        tags: true,
        description: true,
        permanentlyClosed: true,
        _status: true,
        updatedAt: true,
        updatedBy: true,
      },
      limit: 500,
      sort: "-updatedAt",
      depth: 1,
    }),
    payload.find({
      collection: "areas",
      req,
      user,
      overrideAccess: false,
      select: {
        name: true,
      },
      limit: 200,
      sort: "name",
      depth: 0,
    }),
  ]);

  const items: ShopListItem[] = (shopsRes.docs as unknown as Array<Record<string, unknown>>).map((doc) => {
    const comp = computeShopCompleteness({
      name: doc.name,
      type: doc.type,
      area: doc.area,
      latitude: doc.latitude,
      longitude: doc.longitude,
      googleMapsLink: doc.googleMapsLink,
      openingHours: doc.openingHours,
      photos: doc.photos,
      tags: doc.tags,
      description: doc.description,
      permanentlyClosed: doc.permanentlyClosed,
      _status: doc._status,
    });

    const areaName =
      doc.area && typeof doc.area === "object" && typeof (doc.area as { name?: unknown }).name === "string"
        ? (doc.area as { name: string }).name
        : "";

    let thumbUrl: string | null = null;
    if (Array.isArray(doc.photos) && doc.photos[0] && typeof doc.photos[0] === "object") {
      const m = doc.photos[0] as { url?: unknown; sizes?: { thumb?: { url?: unknown } } };
      thumbUrl =
        (typeof m.sizes?.thumb?.url === "string" ? m.sizes.thumb.url : null) ??
        (typeof m.url === "string" ? m.url : null);
    }

    const updatedBy =
      doc.updatedBy && typeof doc.updatedBy === "object"
        ? ((doc.updatedBy as { name?: string; email?: string }).name || (doc.updatedBy as { email?: string }).email || "Staff")
        : "Staff";

    return {
      id: String(doc.id),
      name: typeof doc.name === "string" && doc.name.trim() ? doc.name : "Untitled",
      area: areaName,
      type: doc.type === "cafe" ? "cafe" : "tea_shop",
      status: comp.permanentlyClosed ? "closed" : comp.published ? "published" : "draft",
      thumbUrl,
      score: comp.score,
      plate: comp.plate,
      summary: comp.summary,
      updatedLabel: formatUpdated(doc.updatedAt),
      updatedBy,
    };
  });

  const areas = areasRes.docs
    .map((a) => (typeof a.name === "string" ? a.name.trim() : ""))
    .filter(Boolean);

  return <ShopsListClient items={items} areas={areas} />;
}
