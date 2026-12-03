"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ListingFilesControl } from "@/components/listing-files-control";
import {
  ListingDetail,
  ListingStatusInput,
  deleteListing,
  getListing,
  updateListingStatus,
} from "@/lib/listing-api";
import { apiErrorDetail } from "@/lib/api";
import { AuthError, clearSession } from "@/lib/auth";
import { resolveMediaUrl } from "@/lib/env";
import { describeLoadError } from "@/lib/load-error";
import { notifyPendingListingsChanged } from "@/lib/pending-listing-count";
import { FieldErrors, parseFieldErrors } from "@/lib/use-managed-list";
import { ListingChangeHistory } from "../listing-change-history";
import { ListingModerationPanel } from "../listing-moderation-panel";
import { ListingProfileView } from "../listing-profile-view";
import {
  PriceDisplay,
  listingTypeLabel,
  statusLabel,
} from "../listing-utils";
import styles from "../../../management.module.css";
import detail from "../../../sellers/seller-detail.module.css";

export function ListingDetailClient({
  id,
  fromRequests = false,
}: {
  id: number;
  /** Opened from the Pending Listings queue: "Back" returns there. */
  fromRequests?: boolean;
}) {
  const router = useRouter();
  const backHref = fromRequests ? "/admin/catalog/listings/requests" : "/admin/catalog/listings";
  const backLabel = fromRequests ? "← Back to Pending Listings" : "← Back to Listings";
  const [listing, setListing] = useState<ListingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [moderating, setModerating] = useState(false);
  const [moderationErrors, setModerationErrors] = useState<FieldErrors>({});
  const [moderationError, setModerationError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function handleAuthError(err: unknown): boolean {
    if (err instanceof AuthError) {
      clearSession("admin");
      router.replace("/admin/login");
      return true;
    }
    return false;
  }

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setLoadError(null);

    getListing(id)
      .then((detail) => {
        if (!cancelled) setListing(detail);
      })
      .catch((err) => {
        if (cancelled) return;
        if (!handleAuthError(err)) {
          // A deleted listing is a soft delete: its detail answers 404, and so
          // does the id of a gig (those open under Gigs).
          setLoadError(describeLoadError(err, "This listing was not found — it may have been deleted, or it is a gig (gigs are under Gigs).", "Couldn't load this listing. Please try again."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleModerationSubmit(input: ListingStatusInput) {
    setModerating(true);
    setModerationErrors({});
    setModerationError(null);
    try {
      setListing(await updateListingStatus(id, input));
      notifyPendingListingsChanged();
    } catch (err) {
      if (!handleAuthError(err)) {
        const { fieldErrors, message } = parseFieldErrors(err);
        setModerationErrors(fieldErrors);
        setModerationError(message);
      }
    } finally {
      setModerating(false);
    }
  }

  /** After a files change the content change log has a new row: load the
   * listing again so it shows. The status never changes for an admin. */
  async function refreshAfterFiles() {
    try {
      setListing(await getListing(id));
    } catch (err) {
      handleAuthError(err);
    }
  }

  async function handleDelete() {
    if (!listing) return;
    if (!window.confirm(`Delete listing "${listing.title}"? It will disappear from the list.`)) {
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteListing(id);
      notifyPendingListingsChanged();
      router.push("/admin/catalog/listings");
    } catch (err) {
      if (!handleAuthError(err)) {
        setDeleteError(apiErrorDetail(err) ?? "Couldn't delete this listing. Please try again.");
      }
      setDeleting(false);
    }
  }

  if (loading) {
    return <p className={styles.stateRow}>Loading…</p>;
  }

  if (loadError || !listing) {
    return (
      <div>
        <button
          type="button"
          className={styles.backLink}
          onClick={() => router.push(backHref)}
        >
          {backLabel}
        </button>
        <p className={styles.errorBanner}>{loadError ?? "Listing not found."}</p>
      </div>
    );
  }

  const activeSkus = listing.skus.filter((sku) => sku.is_active).length;

  return (
    <div className={detail.page}>
      <button type="button" className={detail.back} onClick={() => router.push(backHref)}>
        {backLabel}
      </button>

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
              {statusLabel(listing.status)}
            </span>
            {listing.listing_type && (
              <span className={`${detail.badge} ${detail.bGray}`}>{listingTypeLabel(listing.listing_type)}</span>
            )}
            {listing.brand_name && <span className={`${detail.badge} ${detail.bGray}`}>{listing.brand_name}</span>}
          </div>
        </div>
        <div className={detail.headerActions}>
          <button
            type="button"
            className={`${detail.btn} ${detail.btnPrimary}`}
            onClick={() => router.push(`/admin/catalog/listings/${id}/edit`)}
          >
            Edit product
          </button>
          <button
            type="button"
            className={`${detail.btn} ${detail.btnOutlineDanger}`}
            onClick={handleDelete}
            disabled={deleting}
          >
            {deleting ? "Deleting…" : "Delete"}
          </button>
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
          <p className={detail.statLabel}>Active SKUs</p>
          <p className={detail.statValue}>
            {activeSkus} <span style={{ fontSize: "0.85rem", fontWeight: 500, color: "#78897f" }}>of {listing.skus.length}</span>
          </p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Last updated</p>
          <p className={detail.statValue}>{new Date(listing.updated_at).toLocaleDateString()}</p>
        </div>
      </div>
      {deleteError && <p className={detail.error}>{deleteError}</p>}

      <ListingModerationPanel
        key={listing.status_change_logs.length}
        listing={listing}
        fieldErrors={moderationErrors}
        formError={moderationError}
        submitting={moderating}
        onSubmit={handleModerationSubmit}
      />

      <ListingProfileView listing={listing} />

      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Thumbnail and gallery</h2>
          <p className={detail.cardDesc}>Replace the pictures buyers see. Saved separately from the form.</p>
        </div>
        <ListingFilesControl
          mode="live"
          scope="admin"
          loginPath="/admin/login"
          listingId={id}
          imageUrl={listing.image_url}
          media={listing.media}
          onSaved={() => void refreshAfterFiles()}
        />
      </div>

      <ListingChangeHistory logs={listing.info_change_logs ?? []} />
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
