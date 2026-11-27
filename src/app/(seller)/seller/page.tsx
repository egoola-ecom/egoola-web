"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import shell from "../seller-shell.module.css";
import { useSeller } from "./seller-context";

const TILES = [
  { href: "/seller/listings", icon: "🛍️", title: "Listings", text: "Add and manage your products." },
  { href: "/seller/gigs", icon: "🧰", title: "Gigs", text: "Offer freelance services for sale." },
  { href: "/seller/jobs", icon: "📋", title: "Job board", text: "Find jobs posted by buyers and bid on them." },
  { href: "/seller/bids", icon: "📨", title: "My bids", text: "Track the bids you've placed." },
  { href: "/seller/orders", icon: "📦", title: "Orders", text: "See and fulfil incoming orders." },
  { href: "/seller/profile", icon: "👤", title: "My profile", text: "Update your details and documents." },
];

export default function SellerDashboardPage() {
  const router = useRouter();
  const { me } = useSeller();

  // A seller who cannot operate (verified AND active) only has the profile.
  useEffect(() => {
    if (!me.can_operate) router.replace("/seller/profile");
  }, [me.can_operate, router]);

  if (!me.can_operate) return <div className={shell.state}>Opening your profile…</div>;

  return (
    <div>
      <h1 className={shell.pageTitle}>Seller dashboard</h1>
      <p className={shell.pageText}>Your home for listings, gigs, jobs and orders.</p>

      <div className={shell.dashWelcome}>
        <div>
          <div className={shell.dashWelcomeTitle}>Welcome back, {me.name}</div>
          <p className={shell.dashWelcomeText}>
            Your account is approved and active. Everything below is one click away.
          </p>
        </div>
      </div>

      <div className={shell.dashGrid}>
        {TILES.map((tile) => (
          <Link key={tile.href} href={tile.href} className={shell.dashTile}>
            <span className={shell.dashTileIcon} aria-hidden="true">
              {tile.icon}
            </span>
            <div className={shell.dashTileTitle}>{tile.title}</div>
            <p className={shell.dashTileText}>{tile.text}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
