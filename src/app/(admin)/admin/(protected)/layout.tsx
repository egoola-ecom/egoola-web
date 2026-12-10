"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logout } from "@/lib/auth";
import { usePendingGigCount } from "@/lib/pending-gig-count";
import { usePendingListingCount } from "@/lib/pending-listing-count";
import { useSellerRequestCount } from "@/lib/seller-request-count";
import { useAuthGuard } from "@/lib/use-auth-guard";
import styles from "./admin-shell.module.css";


/** Small stroke icons (24px grid) for the sidebar. */
const ICONS: Record<string, string> = {
  dashboard: "M3 13h8V3H3zM13 21h8v-6h-8zM13 3v6h8V3zM3 21h8v-6H3z",
  admins: "M12 3l8 3v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6zM9 12l2 2 4-4",
  sellers: "M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0M9 20v-6h6v6",
  buyers: "M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM22 21v-2a4 4 0 00-3-3.9M16 3.1a4 4 0 010 7.8",
  wishlists: "M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 00-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 000-7.8z",
  reviews: "M12 2l3 6 7 1-5 5 1.2 7L12 18l-6.2 3L7 14 2 9l7-1z",
  orders: "M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4zM3 6h18M16 10a4 4 0 01-8 0",
  payments: "M2 6h20v12H2zM2 10h20M6 15h4",
  geography: "M12 22s8-6.3 8-12a8 8 0 10-16 0c0 5.7 8 12 8 12zM12 13a3 3 0 100-6 3 3 0 000 6z",
  catalog: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  listing: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  cms: "M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z",
  guide: "M4 19.5A2.5 2.5 0 016.5 17H20M4 19.5A2.5 2.5 0 006.5 22H20V2H6.5A2.5 2.5 0 004 4.5zM9 7h7M9 11h5",
  dot: "M12 12h.01",
  chevron: "M9 6l6 6-6 6",
};

function Icon({ name, className }: { name: string; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICONS[name] ?? ICONS.dot} />
    </svg>
  );
}

const SELLER_REQUESTS_HREF = "/admin/sellers/requests";
const SELLERS_HREF = "/admin/sellers";
const CATALOG_HREF = "/admin/catalog";
const LISTINGS_HREF = "/admin/catalog/listings";
const PENDING_LISTINGS_HREF = "/admin/catalog/listings/requests";
const GIGS_HREF = "/admin/gigs";
const PENDING_GIGS_HREF = "/admin/gigs/requests";
const JOBS_HREF = "/admin/jobs";
const ORDERS_HREF = "/admin/orders";
const CARTS_HREF = "/admin/carts";
const PAYMENTS_HREF = "/admin/payments";
const ORDERS_GIGS_HREF = `${ORDERS_HREF}/gigs`;
const BIDDING_HREF = "/admin/bidding";
const COMMISSION_SETTINGS_HREF = "/admin/commission/settings";
const COMMISSION_SELLERS_HREF = "/admin/commission/sellers";
const COMMISSION_WITHDRAWALS_HREF = "/admin/commission/withdrawals";
const COMMISSION_PAYMENTS_HREF = "/admin/commission/commission-payments";
const COMMISSION_PAYOUT_REQUESTS_HREF = "/admin/commission/payout-requests";

/** Which waiting-count a menu entry shows as a badge. */
type Badge = "sellerRequests" | "pendingListings" | "pendingGigs";

interface NavLeaf {
  href: string;
  label: string;
  badge?: Badge;
}

/** A group has no page of its own: it only opens its children, which are
 * links or groups again (Listing > Product > List). `prefixes` are the paths
 * its pages live under, so the group stays open while one of them is shown. */
interface NavGroup {
  icon?: string;
  label: string;
  key: string;
  prefixes: string[];
  children: (NavLeaf | NavGroup)[];
}

type NavItem = { href: string; label: string; icon?: string; superAdminOnly?: boolean } | NavGroup;

function isGroup(item: NavLeaf | NavGroup | NavItem): item is NavGroup {
  return "children" in item;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/admin/admins", label: "Admins", icon: "admins", superAdminOnly: true },
  {
    label: "Sellers",
    icon: "sellers",
    key: "sellers",
    prefixes: [SELLERS_HREF],
    children: [
      { href: SELLER_REQUESTS_HREF, label: "Seller Requests", badge: "sellerRequests" },
      { href: SELLERS_HREF, label: "Seller List" },
    ],
  },
  { href: "/admin/buyers", label: "Buyers", icon: "buyers" },
  { href: CATALOG_HREF, label: "Catalog", icon: "catalog" },
  {
    label: "Listing",
    icon: "listing",
    key: "listing",
    prefixes: [LISTINGS_HREF, GIGS_HREF, JOBS_HREF, BIDDING_HREF],
    children: [
      {
        label: "Product",
        key: "listing-product",
        prefixes: [LISTINGS_HREF],
        children: [
          { href: LISTINGS_HREF, label: "List" },
          { href: PENDING_LISTINGS_HREF, label: "Requested Products", badge: "pendingListings" },
        ],
      },
      {
        label: "Gig",
        key: "listing-gig",
        prefixes: [GIGS_HREF],
        children: [
          { href: GIGS_HREF, label: "Gigs List" },
          { href: PENDING_GIGS_HREF, label: "Requested Gigs", badge: "pendingGigs" },
        ],
      },
      {
        label: "Job",
        key: "listing-job",
        prefixes: [JOBS_HREF, BIDDING_HREF],
        children: [
          { href: JOBS_HREF, label: "Jobs List" },
          { href: BIDDING_HREF, label: "Bidding" },
        ],
      },
    ],
  },
  {
    label: "Orders",
    icon: "orders",
    key: "orders",
    prefixes: [ORDERS_HREF, CARTS_HREF, PAYMENTS_HREF],
    children: [
      { href: ORDERS_HREF, label: "Products" },
      { href: ORDERS_GIGS_HREF, label: "Gigs" },
      { href: CARTS_HREF, label: "Carts" },
      { href: PAYMENTS_HREF, label: "Payments" },
    ],
  },
  { href: "/admin/wishlists", label: "Wishlists", icon: "wishlists" },
  { href: "/admin/reviews", label: "Reviews", icon: "reviews" },
  {
    label: "Commission",
    icon: "payments",
    key: "commission",
    prefixes: ["/admin/commission"],
    children: [
      { href: COMMISSION_SETTINGS_HREF, label: "Settings" },
      { href: COMMISSION_SELLERS_HREF, label: "Sellers" },
      { href: COMMISSION_PAYOUT_REQUESTS_HREF, label: "Payout Requests" },
      { href: COMMISSION_WITHDRAWALS_HREF, label: "Withdrawals" },
      { href: COMMISSION_PAYMENTS_HREF, label: "Commission Payments" },
    ],
  },
  { href: "/admin/geography", label: "Geography", icon: "geography" },
  { href: "/admin/payment-gateways", label: "Payment Gateways", icon: "payments" },
  { href: "/admin/cms", label: "CMS", icon: "cms" },
  { href: "/admin/guide", label: "Admin Guide", icon: "guide" },
];

/** A parent entry must not light up while a sibling page that lives under its
 * path is open: "Seller List" vs Seller Requests, "Catalog" and "All Listings"
 * vs the listing pages and the pending list, "Gigs List" vs Requested Gigs. */
function isNavActive(pathname: string, href: string): boolean {
  if (href === SELLERS_HREF) {
    return pathname.startsWith(href) && !pathname.startsWith(SELLER_REQUESTS_HREF);
  }
  if (href === CATALOG_HREF) {
    return pathname.startsWith(href) && !pathname.startsWith(LISTINGS_HREF);
  }
  if (href === LISTINGS_HREF) {
    return pathname.startsWith(href) && !pathname.startsWith(PENDING_LISTINGS_HREF);
  }
  if (href === ORDERS_HREF) {
    return pathname.startsWith(href) && !pathname.startsWith(ORDERS_GIGS_HREF);
  }
  if (href === GIGS_HREF) {
    return pathname.startsWith(href) && !pathname.startsWith(PENDING_GIGS_HREF);
  }
  return pathname.startsWith(href);
}

/** What is waiting inside a group (all levels): shown on its row while it is
 * collapsed. */
function waitingIn(group: NavGroup, counts: Record<Badge, number | null>): number {
  return group.children.reduce(
    (sum, child) =>
      sum +
      (isGroup(child)
        ? waitingIn(child, counts)
        : child.badge
          ? (counts[child.badge] ?? 0)
          : 0),
    0,
  );
}

function NavGroupView({
  item,
  pathname,
  counts,
  toggled,
  onToggle,
  depth = 0,
}: {
  item: NavGroup;
  pathname: string;
  counts: Record<Badge, number | null>;
  /** The groups the admin opened or closed by hand; the rest follow the page. */
  toggled: Record<string, boolean>;
  onToggle: (key: string, open: boolean) => void;
  depth?: number;
}) {
  const inGroup = item.prefixes.some((prefix) => pathname.startsWith(prefix));
  const open = toggled[item.key] ?? inGroup;
  const waiting = waitingIn(item, counts);
  const panelId = `nav-${item.key}`;
  return (
    <div>
      <button
        type="button"
        className={`${styles.navLink} ${styles.navGroup} ${depth > 0 ? styles.navSubLink : ""} ${
          inGroup ? styles.navGroupActive : ""
        }`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => onToggle(item.key, !open)}
      >
        {item.icon && <Icon name={item.icon} className={styles.navIcon} />}
        <span className={styles.navLabel}>
          {item.label}
          {!open && waiting > 0 && <span className={styles.navCount}>{waiting}</span>}
        </span>
        <Icon
          name="chevron"
          className={`${styles.navChevron} ${open ? styles.navChevronOpen : ""}`}
        />
      </button>
      {open && (
        <div id={panelId} className={styles.navSub}>
          {item.children.map((child) => {
            if (isGroup(child)) {
              return (
                <NavGroupView
                  key={child.key}
                  item={child}
                  pathname={pathname}
                  counts={counts}
                  toggled={toggled}
                  onToggle={onToggle}
                  depth={depth + 1}
                />
              );
            }
            const count = child.badge ? counts[child.badge] : null;
            return (
              <Link
                key={child.href}
                href={child.href}
                className={`${styles.navLink} ${styles.navSubLink} ${
                  isNavActive(pathname, child.href) ? styles.navLinkActive : ""
                }`}
              >
                {child.label}
                {count != null && count > 0 && <span className={styles.navCount}>{count}</span>}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AdminProtectedLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const router = useRouter();
  const pathname = usePathname();
  const { session, checked } = useAuthGuard("admin", "/admin/login");
  const ready = checked && Boolean(session);
  const counts: Record<Badge, number | null> = {
    sellerRequests: useSellerRequestCount(ready),
    pendingListings: usePendingListingCount(ready),
    pendingGigs: usePendingGigCount(ready),
  };
  // A group follows the page: it is open while one of its pages is shown.
  // Once the admin clicks it, their choice wins.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});

  if (!checked || !session) {
    return <div className={styles.checking}>Checking session…</div>;
  }

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.logoRow}>
          <span className={styles.logoMark} aria-hidden="true">
            e
          </span>
          <span className={styles.logoText}>
            <span className={styles.logo}>
              <span className={styles.logoDark}>eg</span>
              <span className={styles.logoGreen}>oola</span>
            </span>
            <span className={styles.badge}>Admin Panel</span>
          </span>
        </div>
        <nav className={styles.nav}>
          {NAV_ITEMS.filter(
            // Admin Management is super-admin only: a plain admin gets 403 on
            // every /accounts/admins/ call, so the link is not shown at all.
            (item) =>
              !("superAdminOnly" in item && item.superAdminOnly) ||
              session.admin_type !== "admin",
          ).map((item) =>
            isGroup(item) ? (
              <NavGroupView
                key={item.key}
                item={item}
                pathname={pathname}
                counts={counts}
                toggled={toggled}
                onToggle={(key, open) => setToggled({ ...toggled, [key]: open })}
              />
            ) : (
              <Link
                key={item.href}
                href={item.href}
                className={`${styles.navLink} ${
                  isNavActive(pathname, item.href) ? styles.navLinkActive : ""
                }`}
              >
                {item.icon && <Icon name={item.icon} className={styles.navIcon} />}
                <span className={styles.navLabel}>{item.label}</span>
              </Link>
            ),
          )}
        </nav>
      </aside>

      <div className={styles.main}>
        <header className={styles.topbar}>
          <div className={styles.greeting}>
            <span className={styles.greetingSmall}>Welcome back</span>
            <span className={styles.greetingName}>{session.name}</span>
          </div>
          <div className={styles.topRight}>
            <span className={styles.userChip}>
              <span className={styles.userAvatar} aria-hidden="true">
                {(session.name || "A").trim().charAt(0).toUpperCase()}
              </span>
              <span className={styles.userName}>
                {session.admin_type === "admin" ? "Admin" : "Super admin"}
              </span>
            </span>
            <button
              type="button"
              className={styles.logoutButton}
              onClick={() => {
                logout("admin");
                router.replace("/admin/login");
              }}
            >
              Log out
            </button>
          </div>
        </header>
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
