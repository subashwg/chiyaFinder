import Link from "next/link";
import type { AdminViewServerProps } from "payload";
import { getShopTimezone } from "@/lib/opening-hours";
import { computeShopCompleteness } from "@/lib/shopCompleteness";
import { PlusSvg } from "./AdminIcons";

function getGreeting(timeZone: string): string {
  try {
    const hourStr = new Intl.DateTimeFormat("en-US", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(new Date());
    const h = Number(hourStr);
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  } catch {
    return "Good afternoon";
  }
}

function formatDate(iso: unknown): string {
  if (typeof iso !== "string") return "";
  try {
    return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  } catch {
    return "";
  }
}

export async function AdminDashboard(props: AdminViewServerProps) {
  const { payload, initPageResult, user } = props;
  const req = initPageResult?.req;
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

  const docs = shopsRes.docs as unknown as Array<Record<string, unknown>>;

  let publishedCount = 0;
  let draftCount = 0;
  let closedCount = 0;
  let publishedMissingCount = 0;

  const attentionItems: Array<{
    id: string;
    name: string;
    plate: string;
    sentence: string;
    actionLabel: string;
    href: string;
  }> = [];

  const areaCounts = new Map<string, number>();
  for (const area of areasRes.docs) {
    if (typeof area.name === "string") areaCounts.set(area.name, 0);
  }

  for (const doc of docs) {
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

    if (comp.permanentlyClosed) {
      closedCount += 1;
    } else if (comp.published) {
      publishedCount += 1;
      if (comp.missing.length > 0) publishedMissingCount += 1;
    } else {
      draftCount += 1;
    }

    if (doc.area && typeof doc.area === "object" && typeof (doc.area as { name?: unknown }).name === "string") {
      const areaName = (doc.area as { name: string }).name;
      areaCounts.set(areaName, (areaCounts.get(areaName) ?? 0) + 1);
    }

    if (comp.attentionSentence && comp.attentionAction) {
      attentionItems.push({
        id: String(doc.id),
        name: typeof doc.name === "string" && doc.name.trim() ? doc.name : "Untitled shop",
        plate: comp.plate,
        sentence: comp.attentionSentence,
        actionLabel: comp.attentionAction.label,
        href: `/admin/collections/shops/${doc.id}?tab=${comp.attentionAction.tab}`,
      });
    }
  }

  const total = docs.length;
  const pubPct = total > 0 ? (publishedCount / total) * 100 : 0;
  const draftPct = total > 0 ? (draftCount / total) * 100 : 0;
  const closedPct = total > 0 ? (closedCount / total) * 100 : 0;

  const staffUser = (user ?? {}) as { name?: string; email?: string };
  const firstName = (staffUser.name?.trim().split(/\s+/)[0] || staffUser.email || "friend").trim();
  const greeting = getGreeting(getShopTimezone());

  const maxAreaCount = Math.max(1, ...Array.from(areaCounts.values()));
  const recent = docs.slice(0, 5);

  return (
    <main
      style={{
        padding: "24px var(--gutter-h) 48px",
        maxWidth: 1240,
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        gap: 24,
      }}
      data-testid="admin-dashboard"
    >
      {/* Header & primary actions */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 16,
        }}
      >
        <div>
          <h1 className="cf-display" style={{ fontSize: 34, margin: 0, color: "var(--cf-ink)" }}>
            {greeting}, {firstName}
          </h1>
          <p style={{ marginTop: 6, fontSize: 16, color: "var(--cf-ink-soft)" }}>
            {total} {total === 1 ? "shop" : "shops"} in directory · {draftCount} {draftCount === 1 ? "draft" : "drafts"} ·{" "}
            {publishedMissingCount} published {publishedMissingCount === 1 ? "shop needs" : "shops need"} something
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <Link href="/admin/collections/shops/create" className="cf-btn cf-btn-primary">
            <PlusSvg />
            Add a tea shop
          </Link>
          <Link href="/admin/collections/shops/create?type=cafe" className="cf-btn cf-btn-outline">
            <PlusSvg />
            Add a cafe
          </Link>
        </div>
      </div>

      {/* What people can see */}
      <section className="cf-card" style={{ padding: 20 }} aria-labelledby="visibility-heading">
        <h2 id="visibility-heading" className="cf-display" style={{ fontSize: 22, margin: "0 0 12px" }}>
          What people can see
        </h2>
        <div
          style={{
            height: 16,
            borderRadius: 999,
            overflow: "hidden",
            display: "flex",
            background: "var(--cf-ground)",
            border: "2px solid var(--cf-border)",
          }}
          role="img"
          aria-label={`${publishedCount} published, ${draftCount} drafts, ${closedCount} closed for good`}
        >
          {pubPct > 0 && <div style={{ width: `${pubPct}%`, background: "var(--cf-open)" }} />}
          {draftPct > 0 && <div style={{ width: `${draftPct}%`, background: "var(--cf-marigold)" }} />}
          {closedPct > 0 && <div style={{ width: `${closedPct}%`, background: "var(--cf-closed)" }} />}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, marginTop: 12 }}>
          <span className="cf-status cf-status--published">
            <span className="cf-status__dot" />
            Published: {publishedCount}
          </span>
          <span className="cf-status cf-status--draft">
            <span className="cf-status__dot" />
            Drafts: {draftCount}
          </span>
          <span className="cf-status cf-status--closed">
            <span className="cf-status__dot" />
            Closed for good: {closedCount}
          </span>
        </div>
      </section>

      {/* Two-column body */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))",
          gap: 20,
          alignItems: "start",
        }}
      >
        {/* Left: Needs your attention */}
        <section className="cf-card" style={{ padding: 20 }} aria-labelledby="attention-heading" data-testid="attention-queue">
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, marginBottom: 12 }}>
            <h2 id="attention-heading" className="cf-display" style={{ fontSize: 22, margin: 0 }}>
              Needs your attention
            </h2>
            <span style={{ fontSize: 13, color: "var(--cf-ink-soft)", fontWeight: 600 }}>
              {attentionItems.length} {attentionItems.length === 1 ? "item" : "items"}
            </span>
          </div>

          {attentionItems.length === 0 ? (
            <p style={{ color: "var(--cf-ink-soft)", fontSize: 15 }}>
              Every published shop is complete and ready for visitors.
            </p>
          ) : (
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column" }}>
              {attentionItems.slice(0, 12).map((item) => (
                <li
                  key={item.id}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    padding: "12px 0",
                    borderBottom: "1px dashed var(--cf-border-subtle)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "flex-start", gap: 12, minWidth: 0, flex: "1 1 220px" }}>
                    <span className="cf-plate" style={{ fontSize: 15, flexShrink: 0 }}>
                      {item.plate}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div className="cf-display" style={{ fontSize: 18, color: "var(--cf-ink)" }}>
                        {item.name}
                      </div>
                      <div style={{ fontSize: 14, color: "var(--cf-ink-soft)" }}>{item.sentence}</div>
                    </div>
                  </div>
                  <Link href={item.href} className="cf-btn cf-btn-outline" style={{ flexShrink: 0 }}>
                    {item.actionLabel}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Right column: Shops by area, Recently updated, Reported reviews placeholder */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <section className="cf-card" style={{ padding: 20 }} aria-labelledby="areas-heading">
            <h2 id="areas-heading" className="cf-display" style={{ fontSize: 22, margin: "0 0 12px" }}>
              Shops by area
            </h2>
            {areaCounts.size === 0 ? (
              <p style={{ color: "var(--cf-ink-soft)" }}>
                No areas yet.{" "}
                <Link href="/admin/collections/areas/create" style={{ fontWeight: 700, textDecoration: "underline" }}>
                  Add an area
                </Link>
              </p>
            ) : (
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 10 }}>
                {Array.from(areaCounts.entries()).map(([areaName, count]) => (
                  <li key={areaName}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 600, marginBottom: 4 }}>
                      <span>{areaName}</span>
                      <span>{count}</span>
                    </div>
                    <div
                      style={{
                        height: 10,
                        borderRadius: 999,
                        background: "var(--cf-ground)",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: `${(count / maxAreaCount) * 100}%`,
                          height: "100%",
                          background: "var(--cf-ink)",
                          borderRadius: 999,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="cf-card" style={{ padding: 20 }} aria-labelledby="recent-heading">
            <h2 id="recent-heading" className="cf-display" style={{ fontSize: 22, margin: "0 0 12px" }}>
              Recently updated
            </h2>
            {recent.length === 0 ? (
              <p style={{ color: "var(--cf-ink-soft)" }}>No shops added yet.</p>
            ) : (
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column" }}>
                {recent.map((doc) => {
                  const statusLabel = doc.permanentlyClosed === true ? "Closed for good" : doc._status === "published" ? "Published" : "Draft";
                  const editor =
                    doc.updatedBy && typeof doc.updatedBy === "object"
                      ? ((doc.updatedBy as { name?: string; email?: string }).name || (doc.updatedBy as { email?: string }).email || "Staff")
                      : "Staff";
                  return (
                    <li
                      key={String(doc.id)}
                      style={{
                        padding: "10px 0",
                        borderBottom: "1px dashed var(--cf-border-subtle)",
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 10,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <Link
                          href={`/admin/collections/shops/${doc.id}`}
                          className="cf-display"
                          style={{ fontSize: 17, textDecoration: "none", color: "var(--cf-ink)" }}
                        >
                          {typeof doc.name === "string" ? doc.name : "Untitled"}
                        </Link>
                        <div style={{ fontSize: 13, color: "var(--cf-ink-soft)" }}>
                          {statusLabel} · {editor}
                        </div>
                      </div>
                      <span style={{ fontSize: 12, color: "var(--cf-ink-soft)", whiteSpace: "nowrap" }}>
                        {formatDate(doc.updatedAt)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section
            style={{
              padding: 20,
              borderRadius: "var(--cf-radius-card)",
              border: "2px dashed var(--cf-border)",
              background: "var(--cf-steam)",
            }}
            aria-labelledby="reviews-placeholder-heading"
          >
            <h2 id="reviews-placeholder-heading" className="cf-display" style={{ fontSize: 20, margin: "0 0 6px" }}>
              Reported reviews
            </h2>
            <p style={{ fontSize: 14, color: "var(--cf-ink-soft)" }}>
              Customer accounts and review moderation arrive in the next phase. Reported reviews will appear here for staff review.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
