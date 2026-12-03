"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ListingFilesControl } from "@/components/listing-files-control";
import { apiErrorDetail } from "@/lib/api";
import { AuthError, clearSession } from "@/lib/auth";
import { resolveMediaUrl } from "@/lib/env";
import { describeLoadError } from "@/lib/load-error";
import {
  GigDetail,
  deleteGig,
  getGig,
  updateGigStatus,
} from "@/lib/gig-api";
import { ListingStatusInput } from "@/lib/listing-api";
import { notifyPendingGigsChanged } from "@/lib/pending-gig-count";
import { FieldErrors, parseFieldErrors } from "@/lib/use-managed-list";
import { ListingChangeHistory } from "../../catalog/listings/listing-change-history";
import { ListingModerationPanel } from "../../catalog/listings/listing-moderation-panel";
import { statusLabel } from "../../catalog/listings/listing-utils";
import { GigProfileView } from "../gig-profile-view";
import { RateDisplay } from "../gig-utils";
import styles from "../../management.module.css";
import detail from "../../sellers/seller-detail.module.css";

export function GigDetailClient({
  id,
  fromRequests = false,
}: {
  id: number;
  /** Opened from the Pending Gigs queue: "Back" returns there. */
  fromRequests?: boolean;
}) {
  const router = useRouter();
  const backHref = fromRequests ? "/admin/gigs/requests" : "/admin/gigs";
  const backLabel = fromRequests ? "← Back to Pending Gigs" : "← Back to Gigs";
  const [gig, setGig] = useState<GigDetail | null>(null);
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

    getGig(id)
      .then((detail) => {
        if (!cancelled) setGig(detail);
      })
      .catch((err) => {
        if (cancelled) return;
        if (!handleAuthError(err)) {
          // A deleted gig is a soft delete: its detail answers 404, and so
          // does the id of a product (those open under Listings).
          setLoadError(describeLoadError(err, "This gig was not found — it may have been deleted, or it is a product (products are under Listings).", "Couldn't load this gig. Please try again."));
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
      setGig(await updateGigStatus(id, input));
      notifyPendingGigsChanged();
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
   * gig again so it shows. The status never changes for an admin. */
  async function refreshAfterFiles() {
    try {
      setGig(await getGig(id));
    } catch (err) {
      handleAuthError(err);
    }
  }

  async function handleDelete() {
    if (!gig) return;
    if (!window.confirm(`Delete gig "${gig.title}"? It will disappear from the list.`)) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteGig(id);
      notifyPendingGigsChanged();
      router.push("/admin/gigs");
    } catch (err) {
      if (!handleAuthError(err)) {
        setDeleteError(apiErrorDetail(err) ?? "Couldn't delete this gig. Please try again.");
      }
      setDeleting(false);
    }
  }

  if (loading) {
    return <p className={styles.stateRow}>Loading…</p>;
  }

  if (loadError || !gig) {
    return (
      <div>
        <button type="button" className={styles.backLink} onClick={() => router.push(backHref)}>
          {backLabel}
        </button>
        <p className={styles.errorBanner}>{loadError ?? "Gig not found."}</p>
      </div>
    );
  }

  // The "from" rate names what it is for: the cheapest active package.
  const cheapest = [...gig.skus]
    .filter((sku) => sku.is_active)
    .sort((a, b) => Number(a.effective_price) - Number(b.effective_price))[0];

  const activePackages = gig.skus.filter((sku) => sku.is_active).length;

  return (
    <div className={detail.page}>
      <button type="button" className={detail.back} onClick={() => router.push(backHref)}>
        {backLabel}
      </button>

      <header className={detail.header}>
        <span className={detail.avatar} style={{ borderRadius: 16 }}>
          {gig.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={resolveMediaUrl(gig.image_url) ?? undefined} alt="" />
          ) : (
            "🛠️"
          )}
        </span>
        <div className={detail.headerMain}>
          <h1 className={detail.name}>{gig.title}</h1>
          {gig.title_bn && <div className={detail.contact}>{gig.title_bn}</div>}
          <div className={detail.badges}>
            <span className={`${detail.badge} ${headerBadge(gig.status)}`}>{statusLabel(gig.status)}</span>
            <span className={`${detail.badge} ${detail.bGray}`}>Service gig</span>
            {gig.urgent && <span className={`${detail.badge} ${detail.bAmber}`}>Urgent</span>}
          </div>
        </div>
        <div className={detail.headerActions}>
          <button
            type="button"
            className={`${detail.btn} ${detail.btnPrimary}`}
            onClick={() => router.push(`/admin/gigs/${id}/edit`)}
          >
            Edit gig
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
          <p className={detail.statLabel}>Starting rate</p>
          <p className={detail.statValue}>
            <RateDisplay
              price={gig.price}
              discountedPrice={gig.discounted_price}
              priceType={cheapest?.price_type ?? null}
              currency={gig.currency}
            />
          </p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Active packages</p>
          <p className={detail.statValue}>
            {activePackages}{" "}
            <span style={{ fontSize: "0.85rem", fontWeight: 500, color: "#78897f" }}>of {gig.skus.length}</span>
          </p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Delivery</p>
          <p className={detail.statValue}>{gig.delivery_days != null ? `${gig.delivery_days} days` : "—"}</p>
        </div>
      </div>
      {deleteError && <p className={detail.error}>{deleteError}</p>}

      <ListingModerationPanel
        key={gig.status_change_logs.length}
        listing={gig}
        noun="gig"
        fieldErrors={moderationErrors}
        formError={moderationError}
        submitting={moderating}
        onSubmit={handleModerationSubmit}
      />

      <GigProfileView gig={gig} />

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
          imageUrl={gig.image_url}
          media={gig.media}
          onSaved={() => void refreshAfterFiles()}
        />
      </div>

      <ListingChangeHistory logs={gig.info_change_logs ?? []} />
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
