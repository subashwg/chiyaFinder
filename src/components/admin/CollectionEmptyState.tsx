import Link from "next/link";
import type { ListViewServerProps } from "payload";
import { PlusSvg } from "./AdminIcons";

const EMPTY_COPY: Record<string, { message: string; cta: string; href: string }> = {
  areas: {
    message: "No neighbourhoods yet. Add your first area so editors can group shops.",
    cta: "Add an area",
    href: "/admin/collections/areas/create",
  },
  media: {
    message: "No photos yet. Upload your first original shop photo.",
    cta: "Upload a photo",
    href: "/admin/collections/media/create",
  },
  staff: {
    message: "No staff accounts found.",
    cta: "Add staff member",
    href: "/admin/collections/staff/create",
  },
};

export async function CollectionEmptyState(props: ListViewServerProps) {
  const { payload, user, collectionConfig } = props;
  const slug = collectionConfig?.slug;
  if (!payload || !slug || !(slug in EMPTY_COPY)) return null;

  const { totalDocs } = await payload
    .count({
      collection: slug as "areas" | "media" | "staff",
      user,
      overrideAccess: false,
    })
    .catch(() => ({ totalDocs: 1 }));

  if (totalDocs > 0) return null;

  const copy = EMPTY_COPY[slug];
  if (!copy) return null;
  return (
    <div className="cf-card cf-empty-state" role="status">
      <p>{copy.message}</p>
      <Link href={copy.href} className="cf-btn cf-btn--primary">
        <PlusSvg />
        <span>{copy.cta}</span>
      </Link>
    </div>
  );
}
