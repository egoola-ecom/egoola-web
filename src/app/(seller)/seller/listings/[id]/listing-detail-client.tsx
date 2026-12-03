"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import management from "@/app/(admin)/admin/(protected)/management.module.css";
import { listingTypeLabel } from "@/app/(admin)/admin/(protected)/catalog/listings/listing-utils";
import { ListingFilesControl } from "@/components/listing-files-control";
import { ApiError } from "@/lib/api";
import {
  SellerListingDetail,
  getSellerListing,
} from "@/lib/seller-listing-api";
import detail from "@/app/(admin)/admin/(protected)/sellers/seller-detail.module.css";
import { PriceDisplay } from "@/app/(admin)/admin/(protected)/catalog/listings/listing-utils";
import { resolveMediaUrl } from "@/lib/env";
import { SELLER_STATUS_LABELS, needsFixing, useListingFailure } from "../listing-status";
import { SellerListingView, StatusTimeline } from "../seller-listing-view";

const NOTICES: Record<string, string> = {
  created: "Listing created. It is waiting for an admin to review it.",
  saved: "Changes saved.",
  resubmitted: "Changes saved. The listing is back with the admin, waiting for review.",
};

/** What the seller needs to know about where the listing stands, and what to
 * do next. */
function StatusBanner({ listing }: { listing: SellerListingDetail }) {
  if (listing.status === "pending") {
    return (
      <div className={detail.notice} role="status">
        <strong>Waiting for review.</strong> An admin will check this listing. You can still edit it
        meanwhile; it keeps its place in the queue.
        {listing.note && <div>Your message to the reviewer: {listing.note}</div>}
      </div>
    );
  }
  if (listing.status === "approved") {
    return (
      <div className={detail.notice} role="status">
        <strong>Approved.</strong> Your edits save right away and the listing stays approved.
        {listing.note && <div>Note from the admin: {listing.note}</div>}
      </div>
    );
  }
  const title =
    listing.status === "rejected"
      ? "An admin rejected this listing."
      : listing.status === "changes_requested"
        ? "An admin asked for changes."
        : "This listing is a draft.";
  return (
    <div className={detail.error} role="status">
      <strong>{title}</strong>
      {listing.note && <div>Reason: {listing.note}</div>}
      <div>
        Edit the listing and save it: saving sends it back to the admin for review.{" "}
        <Link href={`/seller/listings/${listing.id}/edit`}>Edit and send for review</Link>
      </div>
    </div>
  );
}

export function ListingDetailClient({ id, notice }: { id: number; notice: string | null }) {
  const fail = useListingFailure();
  const [listing, setListing] = useState<SellerListingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    getSellerListing(id)
      .then((detail) => {
        if (!cancelled) setListing(detail);
      })
      .catch((err) => {
        if (cancelled) return;
        const message = fail(err);
        if (message == null) return;
        setError(
          err instanceof ApiError && err.status === 404
            ? "We couldn't find this listing. It may belong to someone else or have been removed."
            : message,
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

  /** After a thumbnail change: load the listing again, since a rejected one
   * goes back to "waiting for review" when its picture changes. */
  async function refresh() {
    try {
      setListing(await getSellerListing(id));
    } catch (err) {
      fail(err);
    }
  }

  if (loading) return <p className={management.stateRow}>Loading…</p>;

  if (error || !listing) {
    return (
      <div className={detail.page}>
        <Link href="/seller/listings" className={detail.back}>
          ← Back to my listings
        </Link>
        <p className={detail.error}>{error ?? "Listing not found."}</p>
      </div>
    );
  }

  const activeSkus = listing.skus.filter((sku) => sku.is_active).length;

  return (
    <div className={detail.page}>
      <Link href="/seller/listings" className={detail.back}>
        ← Back to my listings
      </Link>

      <header className={detail.header}>
        <span className={detail.avatar} style={{ borderRadius: 16 }}>
          {listing.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={resolveMediaUrl(listing.image_url) ?? undefined} alt="" />
          ) : (
            "📦"
          )}
        </span>
        <div className={detail.headerMain}>
          <h1 className={detail.name}>{listing.title}</h1>
          {listing.title_bn && <div className={detail.contact}>{listing.title_bn}</div>}
          <div className={detail.badges}>
            <span className={`${detail.badge} ${headerBadge(listing.status)}`}>
              {SELLER_STATUS_LABELS[listing.status] ?? listing.status}
            </span>
            {listing.listing_type && (
              <span className={`${detail.badge} ${detail.bGray}`}>{listingTypeLabel(listing.listing_type)}</span>
            )}
            {listing.brand_name && <span className={`${detail.badge} ${detail.bGray}`}>{listing.brand_name}</span>}
          </div>
        </div>
        <div className={detail.headerActions}>
          <Link href={`/seller/listings/${id}/edit`} className={`${detail.btn} ${detail.btnPrimary}`}>
            {needsFixing(listing.status) ? "Edit and send for review" : "Edit product"}
          </Link>
        </div>
      </header>

      <div className={detail.stats}>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Starting price</p>
          <p className={detail.statValue}>
            <PriceDisplay
              price={listing.price}
              discountedPrice={listing.discounted_price}
              currency={listing.currency}
            />
          </p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Active options</p>
          <p className={detail.statValue}>
            {activeSkus}{" "}
            <span style={{ fontSize: "0.85rem", fontWeight: 500, color: "#78897f" }}>of {listing.skus.length}</span>
          </p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Last updated</p>
          <p className={detail.statValue}>{new Date(listing.updated_at).toLocaleDateString()}</p>
        </div>
      </div>

      {notice && NOTICES[notice] && <p className={detail.notice}>{NOTICES[notice]}</p>}
      <StatusBanner listing={listing} />

      <SellerListingView listing={listing} />

      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Thumbnail and gallery</h2>
          <p className={detail.cardDesc}>
            Changing files does not change the review status. Only saving the listing itself sends it
            back for review.
          </p>
        </div>
        <ListingFilesControl
          mode="live"
          scope="seller"
          loginPath="/login"
          listingId={id}
          imageUrl={listing.image_url}
          media={listing.media}
          onFailure={fail}
          onSaved={() => void refresh()}
        />
      </div>

      <StatusTimeline listing={listing} />
    </div>
  );
}

function headerBadge(status: string): string {
  return status === "approved"
    ? detail.bGreen
    : status === "pending"
      ? detail.bAmber
      : status === "rejected"
        ? detail.bRed
        : status === "changes_requested"
          ? detail.bBlue
          : detail.bGray;
}
