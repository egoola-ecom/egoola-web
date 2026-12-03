"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import management from "@/app/(admin)/admin/(protected)/management.module.css";
import detail from "@/app/(admin)/admin/(protected)/sellers/seller-detail.module.css";
import { Item } from "@/app/(admin)/admin/(protected)/_shared/detail-parts";
import { formatAmount, formatDateTime } from "@/app/(admin)/admin/(protected)/catalog/listings/listing-utils";
import {
  bidStatusLabel,
  bidTone,
  jobStatusLabel,
  jobTone,
} from "@/app/(admin)/admin/(protected)/jobs/job-utils";
import { Modal } from "@/components/modal";
import { describeLoadError } from "@/lib/load-error";
import { SellerBidDetail, cancelMyBid, getMyBid, hiredTierId } from "@/lib/seller-job-api";
import { parseFieldErrors } from "@/lib/use-managed-list";
import styles from "../../jobs/jobs.module.css";
import { useListingFailure } from "../../listings/listing-status";
import { useSeller } from "../../seller-context";
import { BidTierTable } from "../bid-tier-table";

const NOTICES: Record<string, string> = {
  placed: "Bid placed. The buyer will see it and may hire you.",
  saved: "Bid changes saved.",
};

function errorText(err: unknown): string {
  const { fieldErrors, message } = parseFieldErrors(err);
  return (
    fieldErrors.status?.[0] ??
    fieldErrors.detail?.[0] ??
    fieldErrors["0"]?.[0] ??
    Object.values(fieldErrors)[0]?.[0] ??
    message ??
    "Something went wrong."
  );
}

/** What the seller needs to know about where the bid stands. */
function standing(bid: SellerBidDetail): string | null {
  switch (bid.status) {
    case "pending":
      return "Waiting for the buyer. You can still change the price or cancel the bid.";
    case "accepted":
      return "You were hired for this job.";
    case "completed":
      return "This job is done.";
    case "rejected":
      return "The buyer did not pick this bid.";
    case "cancelled":
      return "You cancelled this bid.";
    default:
      return null;
  }
}

export function MyBidDetailClient({ id, notice }: { id: number; notice: string | null }) {
  const fail = useListingFailure();
  const { handleAuthError } = useSeller();
  const [bid, setBid] = useState<SellerBidDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMyBid(id)
      .then((detail) => {
        if (!cancelled) setBid(detail);
      })
      .catch((err) => {
        if (cancelled || handleAuthError(err)) return;
        setLoadError(
          describeLoadError(err, "This bid was not found.", "Couldn't load this bid. Please try again."),
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, handleAuthError]);

  async function cancelBid(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setDialogError(null);
    try {
      setBid(await cancelMyBid(id));
      setConfirming(false);
    } catch (err) {
      if (fail(err) != null) setDialogError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className={management.stateRow}>Loading…</p>;
  if (loadError || !bid) {
    return (
      <div className={detail.page}>
        <Link href="/seller/bids" className={detail.back}>
          ← Back to my bids
        </Link>
        <p className={detail.error}>{loadError ?? "Bid not found."}</p>
      </div>
    );
  }

  const pending = bid.status === "pending";
  const text = standing(bid);
  const quote =
    bid.price_tiers.length === 1
      ? formatAmount(bid.price_tiers[0].total_price)
      : `${bid.price_tiers.length} options`;

  return (
    <div className={detail.page}>
      <Link href="/seller/bids" className={detail.back}>
        ← Back to my bids
      </Link>

      <header className={detail.header}>
        <span className={detail.avatar} style={{ borderRadius: 16 }}>
          #
        </span>
        <div className={detail.headerMain}>
          <h1 className={detail.name}>Bid #{bid.id}</h1>
          <div className={detail.contact}>
            <span>
              on{" "}
              <Link href={`/seller/jobs/${bid.job.id}`} className={detail.docLink}>
                {bid.job.title}
              </Link>
            </span>
          </div>
          <div className={detail.badges}>
            <span className={`${detail.badge} ${bidTone(bid.status)}`}>{bidStatusLabel(bid.status)}</span>
            <span className={`${detail.badge} ${jobTone(bid.job.status)}`}>
              Job: {jobStatusLabel(bid.job.status)}
            </span>
          </div>
        </div>
        <div className={detail.headerActions}>
          {pending && (
            <>
              <Link href={`/seller/bids/${id}/edit`} className={`${detail.btn} ${detail.btnPrimary}`}>
                Edit bid
              </Link>
              <button
                type="button"
                className={`${detail.btn} ${detail.btnOutlineDanger}`}
                onClick={() => {
                  setDialogError(null);
                  setConfirming(true);
                }}
              >
                Cancel bid
              </button>
            </>
          )}
          {(bid.status === "cancelled" || bid.status === "rejected") &&
            bid.job.status === "open_for_bidding" && (
              <Link href={`/seller/jobs/${bid.job.id}`} className={`${detail.btn} ${detail.btnPrimary}`}>
                Open the job to bid again
              </Link>
            )}
        </div>
      </header>

      {notice && NOTICES[notice] && (
        <p className={detail.notice} role="status">
          {NOTICES[notice]}
        </p>
      )}
      {text && (
        <p className={detail.notice} role="status">
          {text}
        </p>
      )}

      <div className={detail.stats}>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Your quote</p>
          <p className={detail.statValue}>{quote}</p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Proposed start</p>
          <p className={detail.statValue}>{bid.proposed_start ? new Date(bid.proposed_start).toLocaleDateString() : "—"}</p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Placed</p>
          <p className={detail.statValue}>{new Date(bid.created_at).toLocaleDateString()}</p>
        </div>
      </div>

      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Bid details</h2>
          <p className={detail.cardDesc}>
            <Link href={`/seller/jobs/${bid.job.id}`} className={detail.docLink}>
              Open the job
            </Link>
          </p>
        </div>
        <dl className={detail.grid}>
          <Item label="Your message" wide>
            {bid.description ? <span style={{ whiteSpace: "pre-line", fontWeight: 400 }}>{bid.description}</span> : ""}
          </Item>
          {bid.note && (
            <Item label="Note" wide>
              {bid.note}
            </Item>
          )}
        </dl>
        <div className={detail.section}>
          <h3 className={detail.sectionTitle}>Schedule</h3>
          <dl className={detail.grid}>
            <Item label="Proposed start">{bid.proposed_start ? formatDateTime(bid.proposed_start) : ""}</Item>
            <Item label="Proposed end">{bid.proposed_end ? formatDateTime(bid.proposed_end) : ""}</Item>
            <Item label="Actual start">{bid.actual_start_date ? formatDateTime(bid.actual_start_date) : ""}</Item>
            <Item label="Actual end">{bid.actual_end_date ? formatDateTime(bid.actual_end_date) : ""}</Item>
            <Item label="Placed">{formatDateTime(bid.created_at)}</Item>
            <Item label="Last changed">{formatDateTime(bid.updated_at)}</Item>
          </dl>
        </div>
      </div>

      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Price options</h2>
          <p className={detail.cardDesc}>What you quoted. The buyer picks one when hiring you.</p>
        </div>
        <BidTierTable tiers={bid.price_tiers} hiredId={hiredTierId(bid)} />
      </div>

      {confirming && (
        <Modal title="Cancel this bid" onClose={() => !busy && setConfirming(false)}>
          <form onSubmit={cancelBid}>
            <p className={styles.dialogText}>
              The bid is withdrawn. You can place a new bid on this job afterwards if it is still open.
            </p>
            {dialogError && <p className={styles.dialogError}>{dialogError}</p>}
            <div className={styles.dialogActions}>
              <button
                type="button"
                className={detail.btn}
                onClick={() => setConfirming(false)}
                disabled={busy}
              >
                Keep bid
              </button>
              <button type="submit" className={`${detail.btn} ${detail.btnDanger}`} disabled={busy}>
                {busy ? "Cancelling…" : "Cancel bid"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
