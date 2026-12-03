"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FavouriteDetail, getFavourite } from "@/lib/admin-favourites-api";
import { ApiError } from "@/lib/api";
import { AuthError, clearSession } from "@/lib/auth";
import { actorLabel, formatDateTime } from "../../_shared/buyer-cell";
import { formatMoney } from "../../_shared/readonly-field";
import { resolveMediaUrl } from "@/lib/env";
import { Item } from "../../_shared/detail-parts";
import detail from "../../sellers/seller-detail.module.css";

const GREEN = ["approved", "active", "verified", "open_for_bidding"];
const AMBER = ["pending", "inactive", "draft"];
const RED = ["rejected", "suspended", "cancelled"];

/** Pill colour for a status word (listing, seller account, verification). */
function tone(status: string): string {
  if (GREEN.includes(status)) return detail.bGreen;
  if (AMBER.includes(status)) return detail.bAmber;
  if (RED.includes(status)) return detail.bRed;
  if (status === "changes_requested") return detail.bBlue;
  return detail.bGray;
}

function label(status: string): string {
  const text = status.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function Pill({ status }: { status: string }) {
  return <span className={`${detail.badge} ${tone(status)}`}>{label(status)}</span>;
}

export function WishlistDetailClient({ id }: { id: number }) {
  const router = useRouter();
  const [fav, setFav] = useState<FavouriteDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setLoadError(null);
    getFavourite(id)
      .then((detail) => {
        if (!cancelled) setFav(detail);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof AuthError) {
          clearSession("admin");
          router.replace("/admin/login");
          return;
        }
        setLoadError(
          err instanceof ApiError && err.status === 404
            ? "This favourite does not exist."
            : "Couldn't load this favourite. Please try again.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) return <p className={detail.empty}>Loading…</p>;
  if (loadError || !fav) {
    return <p className={detail.error}>{loadError ?? "Favourite not found."}</p>;
  }

  const { listing } = fav;

  return (
    <div className={detail.page}>
      <button type="button" className={detail.back} onClick={() => router.push("/admin/wishlists")}>
        ← Back to Wishlists
      </button>

      <header className={detail.header}>
        <span className={detail.avatar} style={{ borderRadius: 16 }}>
          {listing.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={resolveMediaUrl(listing.image_url) ?? undefined} alt="" />
          ) : (
            "♥"
          )}
        </span>
        <div className={detail.headerMain}>
          <h1 className={detail.name}>{listing.title}</h1>
          {listing.title_bn && <div className={detail.contact}>{listing.title_bn}</div>}
          <div className={detail.contact}>
            <span>
              Favourite #{fav.id} · saved by {fav.buyer.name} on {formatDateTime(fav.created_at)}
            </span>
          </div>
          <div className={detail.badges}>
            <span className={`${detail.badge} ${fav.listing_visible ? detail.bGreen : detail.bAmber}`}>
              {fav.listing_visible ? "Visible to buyers" : "Hidden from buyers"}
            </span>
            <span className={`${detail.badge} ${detail.bGray}`} style={{ textTransform: "capitalize" }}>
              {listing.catalog_type}
            </span>
          </div>
        </div>
      </header>

      {!fav.listing_visible && (
        <div className={detail.banner}>
          <span>
            Buyers cannot see this listing now. Check the listing status and the seller&apos;s status and
            verification below.
          </span>
        </div>
      )}

      <section className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Saved listing</h2>
          <p className={detail.cardDesc}>What the buyer favourited and who sells it.</p>
        </div>
        <dl className={detail.grid}>
          <Item label="Listing status">
            <Pill status={listing.status} />
          </Item>
          <Item label="Seller">{listing.seller.name}</Item>
          <Item label="Seller status">
            <Pill status={listing.seller.status} />
          </Item>
          <Item label="Seller verification">
            <Pill status={listing.seller.verification_status} />
          </Item>
        </dl>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem", marginTop: "1.25rem" }}>
          <Link href={`/admin/sellers/${listing.seller.id}`} className={detail.btn}>
            Open the seller
          </Link>
          <Link href={`/admin/wishlists?listing=${listing.id}`} className={detail.btn}>
            Who else saved it
          </Link>
          <Link href={`/admin/carts?listing=${listing.id}`} className={detail.btn}>
            Carts holding it
          </Link>
        </div>
      </section>

      <section className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Saved by</h2>
          <p className={detail.cardDesc}>The buyer who favourited it.</p>
        </div>
        <div className={detail.person}>
          <div className={detail.personName}>
            <Link href={`/admin/buyers/${fav.buyer.id}`}>{fav.buyer.name}</Link>
          </div>
          <div className={detail.personMeta}>
            {fav.buyer.phone} · Wallet {formatMoney(fav.buyer.wallet_balance)} · Account {fav.buyer.status}
          </div>
          <div style={{ display: "flex", gap: "1.1rem", flexWrap: "wrap" }}>
            <Link href={`/admin/wishlists?buyer=${fav.buyer.id}`} className={detail.personLink}>
              Wishlist of this buyer →
            </Link>
            <Link href={`/admin/carts?buyer=${fav.buyer.id}`} className={detail.personLink}>
              Carts of this buyer →
            </Link>
          </div>
        </div>
      </section>

      <section className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Record</h2>
        </div>
        <dl className={detail.grid}>
          <Item label="Saved">{formatDateTime(fav.created_at)}</Item>
          <Item label="Saved by">{actorLabel(fav.creator_name, fav.creator_type)}</Item>
          <Item label="Last changed">{formatDateTime(fav.updated_at)}</Item>
          <Item label="Changed by">{actorLabel(fav.updater_name, fav.updater_type)}</Item>
        </dl>
      </section>
    </div>
  );
}
