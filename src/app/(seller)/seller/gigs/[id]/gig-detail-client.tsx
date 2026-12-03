"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import management from "@/app/(admin)/admin/(protected)/management.module.css";
import detail from "@/app/(admin)/admin/(protected)/sellers/seller-detail.module.css";
import { formatDateTime } from "@/app/(admin)/admin/(protected)/catalog/listings/listing-utils";
import { resolveMediaUrl } from "@/lib/env";
import { RateDisplay } from "@/app/(admin)/admin/(protected)/gigs/gig-utils";
import { ListingFilesControl } from "@/components/listing-files-control";
import { ApiError } from "@/lib/api";
import {
  SellerGigDetail,
  getSellerGig,
} from "@/lib/seller-gig-api";
import { SELLER_STATUS_LABELS, describeStatusLog, needsFixing, useListingFailure } from "../../listings/listing-status";
import { SellerGigView } from "../seller-gig-view";

const NOTICES: Record<string, string> = {
  created: "Gig created. It is waiting for an admin to review it.",
  saved: "Changes saved.",
  resubmitted: "Changes saved. The gig is back with the admin, waiting for review.",
};

/** What the seller needs to know about where the gig stands, and what to do
 * next. */
function StatusBanner({ gig }: { gig: SellerGigDetail }) {
  if (gig.status === "pending") {
    return (
      <div className={detail.banner} role="status">
        <div>
          <strong>Waiting for review.</strong> An admin will check this gig. You can still edit it
          meanwhile; it keeps its place in the queue.
          {gig.note && <div>Your message to the reviewer: {gig.note}</div>}
        </div>
      </div>
    );
  }
  if (gig.status === "approved") {
    return (
      <div className={detail.notice} role="status">
        <strong>Approved.</strong> Your edits save right away and the gig stays approved.
        {gig.note && <div>Note from the admin: {gig.note}</div>}
      </div>
    );
  }
  const title =
    gig.status === "rejected"
      ? "An admin rejected this gig."
      : gig.status === "changes_requested"
        ? "An admin asked for changes."
        : "This gig is a draft.";
  return (
    <div className={detail.error} role="status">
      <strong>{title}</strong>
      {gig.note && <div>Reason: {gig.note}</div>}
      <div>
        Edit the gig and save it: saving sends it back to the admin for review.{" "}
        <Link href={`/seller/gigs/${gig.id}/edit`}>Edit and send for review</Link>
      </div>
    </div>
  );
}

function GigHistory({ gig }: { gig: SellerGigDetail }) {
  const logs = [...gig.status_change_logs].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
  const oldestId = logs.length > 0 ? logs[logs.length - 1].id : null;
  return (
    <div className={detail.card}>
      <div className={detail.cardHead}>
        <h2 className={detail.cardTitle}>History</h2>
        <p className={detail.cardDesc}>Every step this gig has been through.</p>
      </div>
      {logs.length === 0 ? (
        <p className={detail.empty}>No history yet.</p>
      ) : (
        <ol className={detail.timeline}>
          {logs.map((log) => (
            <li key={log.id} className={detail.tlItem}>
              <div className={detail.tlHead}>
                <span className={detail.tlTitle}>{describeStatusLog(log, log.id === oldestId)}</span>
              </div>
              <div className={detail.tlMeta}>{formatDateTime(log.created_at)}</div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function GigDetailClient({ id, notice }: { id: number; notice: string | null }) {
  const fail = useListingFailure();
  const [gig, setGig] = useState<SellerGigDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    getSellerGig(id)
      .then((detail) => {
        if (!cancelled) setGig(detail);
      })
      .catch((err) => {
        if (cancelled) return;
        const message = fail(err);
        if (message == null) return;
        setError(
          err instanceof ApiError && err.status === 404
            ? "We couldn't find this gig. It may belong to someone else or have been removed."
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

  /** After a thumbnail change: load the gig again, since a rejected one goes
   * back to "waiting for review" when its picture changes. */
  async function refresh() {
    try {
      setGig(await getSellerGig(id));
    } catch (err) {
      fail(err);
    }
  }

  if (loading) return <p className={management.stateRow}>Loading…</p>;

  if (error || !gig) {
    return (
      <div>
        <Link href="/seller/gigs" className={management.backLink}>
          ← Back to my gigs
        </Link>
        <p className={management.errorBanner}>{error ?? "Gig not found."}</p>
      </div>
    );
  }

  const cheapest = [...gig.skus]
    .filter((sku) => sku.is_active)
    .sort((a, b) => Number(a.effective_price) - Number(b.effective_price))[0];

  const activePackages = gig.skus.filter((sku) => sku.is_active).length;

  return (
    <div className={detail.page}>
      <Link href="/seller/gigs" className={detail.back}>
        ← Back to my gigs
      </Link>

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
            <span className={`${detail.badge} ${headerBadge(gig.status)}`}>
              {SELLER_STATUS_LABELS[gig.status] ?? gig.status}
            </span>
            <span className={`${detail.badge} ${detail.bGray}`}>Service gig</span>
            {gig.urgent && <span className={`${detail.badge} ${detail.bAmber}`}>Urgent</span>}
          </div>
        </div>
        <div className={detail.headerActions}>
          <Link href={`/seller/gigs/${id}/edit`} className={`${detail.btn} ${detail.btnPrimary}`}>
            {needsFixing(gig.status) ? "Edit and send for review" : "Edit gig"}
          </Link>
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

      {notice && NOTICES[notice] && <p className={detail.notice}>{NOTICES[notice]}</p>}
      <StatusBanner gig={gig} />

      <SellerGigView gig={gig} />

      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Thumbnail and gallery</h2>
          <p className={detail.cardDesc}>
            Changing files does not change the review status. Only saving the gig itself sends it
            back for review.
          </p>
        </div>
        <ListingFilesControl
          mode="live"
          scope="seller"
          loginPath="/login"
          listingId={id}
          imageUrl={gig.image_url}
          media={gig.media}
          onFailure={fail}
          onSaved={() => void refresh()}
        />
      </div>

      <GigHistory gig={gig} />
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
