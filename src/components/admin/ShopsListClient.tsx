"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PhotoIcon, PlusSvg } from "./AdminIcons";

export interface ShopListItem {
  id: string;
  name: string;
  area: string;
  type: "tea_shop" | "cafe";
  status: "published" | "draft" | "closed";
  thumbUrl: string | null;
  score: number;
  plate: string;
  summary: string;
  updatedLabel: string;
  updatedBy: string;
}

interface ShopsListClientProps {
  items: ShopListItem[];
  areas: string[];
}

type StatusChip = "all" | "published" | "draft" | "needs_work";

export function ShopsListClient({ items, areas }: ShopsListClientProps) {
  const [search, setSearch] = useState("");
  const [chip, setChip] = useState<StatusChip>("all");
  const [areaFilter, setAreaFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  const publishedCount = items.filter((i) => i.status === "published").length;
  const draftCount = items.filter((i) => i.status === "draft").length;
  const closedCount = items.filter((i) => i.status === "closed").length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (q && !item.name.toLowerCase().includes(q) && !item.area.toLowerCase().includes(q)) return false;
      if (chip === "published" && item.status !== "published") return false;
      if (chip === "draft" && item.status !== "draft") return false;
      if (chip === "needs_work" && (item.status === "closed" || (item.status === "published" && item.score >= 7))) return false;
      if (areaFilter && item.area !== areaFilter) return false;
      if (typeFilter && item.type !== typeFilter) return false;
      return true;
    });
  }, [items, search, chip, areaFilter, typeFilter]);

  const clearFilters = () => {
    setSearch("");
    setChip("all");
    setAreaFilter("");
    setTypeFilter("");
  };

  const chipStyle = (active: boolean) =>
    ({
      borderRadius: 999,
      minHeight: 44,
      padding: "0 16px",
      border: "2px solid var(--cf-border)",
      background: active ? "var(--cf-marigold)" : "var(--cf-chalk)",
      color: active ? "var(--cf-marigold-ink)" : "var(--cf-ink)",
      fontWeight: 700,
      fontSize: 14,
      cursor: "pointer",
    }) as const;

  return (
    <main style={{ padding: "24px var(--gutter-h) 48px", maxWidth: 1240, margin: "0 auto", display: "flex", flexDirection: "column", gap: 18 }} data-testid="shops-list-view">
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 16 }}>
        <div>
          <h1 className="cf-display" style={{ fontSize: 34, margin: 0 }}>
            Shops
          </h1>
          <p style={{ marginTop: 4, fontSize: 15, color: "var(--cf-ink-soft)" }}>
            {items.length} total · {publishedCount} published · {draftCount} drafts · {closedCount} closed for good
          </p>
        </div>
        <Link href="/admin/collections/shops/create" className="cf-btn cf-btn-primary">
          <PlusSvg />
          Add a shop
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="cf-card" style={{ padding: 32, textAlign: "left" }} data-testid="shops-empty-state">
          <h2 className="cf-display" style={{ fontSize: 24, margin: "0 0 8px" }}>
            No shops yet
          </h2>
          <p style={{ color: "var(--cf-ink-soft)", marginBottom: 16 }}>
            No shops yet. Add your first tea shop.
          </p>
          <Link href="/admin/collections/shops/create" className="cf-btn cf-btn-primary">
            <PlusSvg />
            Add a shop
          </Link>
        </div>
      ) : (
        <>
          <section className="cf-card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }} aria-label="Filter shops">
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
              <div style={{ flex: "1 1 220px" }}>
                <label htmlFor="shops-search" style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 4 }}>
                  Search by name
                </label>
                <input
                  id="shops-search"
                  type="search"
                  className="cf-input"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Type a shop or area name..."
                  style={{ width: "100%" }}
                />
              </div>

              <div style={{ flex: "0 1 180px" }}>
                <label htmlFor="shops-area-filter" style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 4 }}>
                  Area
                </label>
                <select
                  id="shops-area-filter"
                  className="cf-input"
                  value={areaFilter}
                  onChange={(e) => setAreaFilter(e.target.value)}
                  style={{ width: "100%" }}
                >
                  <option value="">All areas</option>
                  {areas.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ flex: "0 1 170px" }}>
                <label htmlFor="shops-type-filter" style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 4 }}>
                  Type
                </label>
                <select
                  id="shops-type-filter"
                  className="cf-input"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  style={{ width: "100%" }}
                >
                  <option value="">All types</option>
                  <option value="tea_shop">Tea shop</option>
                  <option value="cafe">Cafe</option>
                </select>
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }} role="group" aria-label="Status filter">
              {(
                [
                  { key: "all", label: "All" },
                  { key: "published", label: "Published" },
                  { key: "draft", label: "Drafts" },
                  { key: "needs_work", label: "Needs work" },
                ] as const
              ).map((c) => (
                <button
                  key={c.key}
                  type="button"
                  aria-pressed={chip === c.key}
                  onClick={() => setChip(c.key)}
                  style={chipStyle(chip === c.key)}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </section>

          {filtered.length === 0 ? (
            <div className="cf-card" style={{ padding: 28 }}>
              <p style={{ marginBottom: 14, color: "var(--cf-ink-soft)" }}>
                No shops match these filters.
              </p>
              <button type="button" className="cf-btn cf-btn-outline" onClick={clearFilters}>
                Clear filters
              </button>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="table cf-responsive-table" style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th scope="col" style={{ textAlign: "left", padding: "12px 14px" }}>Shop</th>
                    <th scope="col" style={{ textAlign: "left", padding: "12px 14px" }}>Type</th>
                    <th scope="col" style={{ textAlign: "left", padding: "12px 14px" }}>Status</th>
                    <th scope="col" style={{ textAlign: "left", padding: "12px 14px" }}>Ready for the app</th>
                    <th scope="col" style={{ textAlign: "left", padding: "12px 14px" }}>Updated</th>
                    <th scope="col" style={{ textAlign: "right", padding: "12px 14px" }}>Open</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((shop) => (
                    <tr key={shop.id} data-testid="shops-list-row">
                      <td style={{ padding: "12px 14px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                          {shop.thumbUrl ? (
                            <img
                              src={shop.thumbUrl}
                              alt=""
                              width={44}
                              height={44}
                              style={{
                                width: 44,
                                height: 44,
                                objectFit: "cover",
                                borderRadius: 4,
                                border: "2px solid var(--cf-border)",
                                flexShrink: 0,
                              }}
                            />
                          ) : (
                            <span
                              aria-hidden="true"
                              style={{
                                width: 44,
                                height: 44,
                                borderRadius: 4,
                                border: "2px dashed var(--cf-border)",
                                background: "var(--cf-steam)",
                                color: "var(--cf-ink-soft)",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                              }}
                            >
                              <PhotoIcon />
                            </span>
                          )}
                          <div>
                            <Link
                              href={`/admin/collections/shops/${shop.id}`}
                              className="cf-display"
                              style={{ fontSize: 18, textDecoration: "none", color: "var(--cf-ink)" }}
                            >
                              {shop.name}
                            </Link>
                            <div style={{ fontSize: 13, color: "var(--cf-ink-soft)" }}>{shop.area || "No area"}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: "12px 14px", fontSize: 14, fontWeight: 600 }}>
                        {shop.type === "cafe" ? "Cafe" : "Tea shop"}
                      </td>
                      <td style={{ padding: "12px 14px" }}>
                        {shop.status === "closed" ? (
                          <span className="cf-status cf-status--closed">
                            <span className="cf-status__dot" />
                            Closed for good
                          </span>
                        ) : shop.status === "published" ? (
                          <span className="cf-status cf-status--published">
                            <span className="cf-status__dot" />
                            Published
                          </span>
                        ) : (
                          <span className="cf-status cf-status--draft">
                            <span className="cf-status__dot" />
                            Draft
                          </span>
                        )}
                      </td>
                      <td style={{ padding: "12px 14px" }}>
                        {shop.status === "closed" ? (
                          <span style={{ fontSize: 13, color: "var(--cf-ink-soft)" }}>
                            Shown as closed, never in Open now
                          </span>
                        ) : (
                          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                            <span className="cf-plate" style={{ fontSize: 14 }}>
                              {shop.plate}
                            </span>
                            <span style={{ fontSize: 13, color: "var(--cf-ink-soft)" }}>{shop.summary}</span>
                          </div>
                        )}
                      </td>
                      <td style={{ padding: "12px 14px", fontSize: 13, color: "var(--cf-ink-soft)" }}>
                        <div>{shop.updatedLabel}</div>
                        <div>{shop.updatedBy}</div>
                      </td>
                      <td style={{ padding: "12px 14px", textAlign: "right" }}>
                        <Link
                          href={`/admin/collections/shops/${shop.id}`}
                          aria-label={`Edit ${shop.name}`}
                          className="cf-btn cf-btn-outline"
                        >
                          Edit
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </main>
  );
}
