"use client";

import { useNav, useTheme } from "@payloadcms/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CloseSvg,
  DashboardIcon,
  InboxIcon,
  LogoutSvg,
  MapPinIcon,
  PhotoIcon,
  StarIcon,
  StoreIcon,
  SunMoonIcon,
  TeaGlassSvg,
  UsersIcon,
} from "./AdminIcons";

interface AdminNavClientProps {
  counts: {
    shops: number;
    areas: number;
    media: number;
  };
  user: {
    name: string;
    email: string;
    role: string;
    canManageStaff: boolean;
  };
}

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase() || "CF";
}

export function AdminNavClient({ counts, user }: AdminNavClientProps) {
  const pathname = usePathname();
  const { hydrated, navOpen, navRef, setNavOpen, shouldAnimate } = useNav();
  const { theme, setTheme } = useTheme();

  const classes = [
    "nav",
    "cf-nav",
    navOpen && "nav--nav-open",
    shouldAnimate && "nav--nav-animate",
    hydrated && "nav--nav-hydrated",
  ]
    .filter(Boolean)
    .join(" ");

  const isActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const closeOnMobile = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setNavOpen(false);
    }
  };

  return (
    <aside className={classes} inert={!navOpen ? true : undefined}>
      <div className="nav__scroll" ref={navRef}>
        <div className="cf-nav__header-row">
          <Link href="/admin" className="cf-nav__brand" onClick={closeOnMobile} style={{ flex: 1 }}>
            <span className="cf-nav__tile">
              <TeaGlassSvg width={24} height={24} />
            </span>
            <span>
              <span className="cf-nav__brand-title">ChiyaFinder</span>
              <span className="cf-nav__brand-sub">Admin</span>
            </span>
          </Link>
          <button
            type="button"
            className="cf-nav__icon-btn cf-nav__close-mobile"
            style={{ display: "none" }}
            aria-label="Close navigation menu"
            onClick={() => setNavOpen(false)}
          >
            <CloseSvg />
          </button>
        </div>

        <nav aria-label="Admin sections" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div>
            <p className="cf-nav__group-label">Work</p>
            <ul className="cf-nav__list">
              <li>
                <Link
                  href="/admin"
                  onClick={closeOnMobile}
                  aria-current={isActive("/admin") ? "page" : undefined}
                  className={`cf-nav__link ${isActive("/admin") ? "cf-nav__link--active" : ""}`}
                >
                  <span className="cf-nav__link-left">
                    <DashboardIcon />
                    <span>Dashboard</span>
                  </span>
                </Link>
              </li>
              <li>
                <Link
                  href="/admin/collections/shops"
                  onClick={closeOnMobile}
                  aria-current={isActive("/admin/collections/shops") ? "page" : undefined}
                  className={`cf-nav__link ${isActive("/admin/collections/shops") ? "cf-nav__link--active" : ""}`}
                >
                  <span className="cf-nav__link-left">
                    <StoreIcon />
                    <span>Shops</span>
                  </span>
                  <span className="cf-nav__count">{counts.shops}</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/admin/collections/areas"
                  onClick={closeOnMobile}
                  aria-current={isActive("/admin/collections/areas") ? "page" : undefined}
                  className={`cf-nav__link ${isActive("/admin/collections/areas") ? "cf-nav__link--active" : ""}`}
                >
                  <span className="cf-nav__link-left">
                    <MapPinIcon />
                    <span>Areas</span>
                  </span>
                  <span className="cf-nav__count">{counts.areas}</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/admin/collections/media"
                  onClick={closeOnMobile}
                  aria-current={isActive("/admin/collections/media") ? "page" : undefined}
                  className={`cf-nav__link ${isActive("/admin/collections/media") ? "cf-nav__link--active" : ""}`}
                >
                  <span className="cf-nav__link-left">
                    <PhotoIcon />
                    <span>Photos</span>
                  </span>
                  <span className="cf-nav__count">{counts.media}</span>
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="cf-nav__group-label">Community, coming next</p>
            <ul className="cf-nav__list">
              <li>
                <span aria-disabled="true" className="cf-nav__link cf-nav__link--disabled">
                  <span className="cf-nav__link-left">
                    <StarIcon />
                    <span>Reviews</span>
                  </span>
                  <span className="cf-nav__soon">Soon</span>
                </span>
              </li>
              <li>
                <span aria-disabled="true" className="cf-nav__link cf-nav__link--disabled">
                  <span className="cf-nav__link-left">
                    <InboxIcon />
                    <span>Shop suggestions</span>
                  </span>
                  <span className="cf-nav__soon">Soon</span>
                </span>
              </li>
            </ul>
          </div>

          {user.canManageStaff && (
            <div>
              <p className="cf-nav__group-label">Team</p>
              <ul className="cf-nav__list">
                <li>
                  <Link
                    href="/admin/collections/staff"
                    onClick={closeOnMobile}
                    aria-current={isActive("/admin/collections/staff") ? "page" : undefined}
                    className={`cf-nav__link ${isActive("/admin/collections/staff") ? "cf-nav__link--active" : ""}`}
                  >
                    <span className="cf-nav__link-left">
                      <UsersIcon />
                      <span>Staff</span>
                    </span>
                  </Link>
                </li>
              </ul>
            </div>
          )}
        </nav>

        <div className="cf-nav__footer">
          <div className="cf-nav__user">
            <span className="cf-nav__avatar" aria-hidden="true">
              {getInitials(user.name, user.email)}
            </span>
            <div className="cf-nav__user-meta">
              <div className="cf-nav__user-name">{user.name || user.email}</div>
              <div className="cf-nav__user-role">{user.role === "admin" ? "Admin" : "Editor"}</div>
            </div>
          </div>
          <div className="cf-nav__actions">
            <button
              type="button"
              className="cf-nav__icon-btn"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              style={{ flex: 1 }}
            >
              <SunMoonIcon />
              <span>{theme === "dark" ? "Light" : "Dark"}</span>
            </button>
            <Link
              href="/admin/logout"
              className="cf-nav__icon-btn"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogoutSvg />
            </Link>
          </div>
        </div>
      </div>
    </aside>
  );
}
