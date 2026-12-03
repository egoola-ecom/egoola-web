"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import management from "@/app/(admin)/admin/(protected)/management.module.css";
import detail from "@/app/(admin)/admin/(protected)/sellers/seller-detail.module.css";
import { Item } from "@/app/(admin)/admin/(protected)/_shared/detail-parts";
import { formatDateTime } from "@/app/(admin)/admin/(protected)/catalog/listings/listing-utils";
import {
  bidStatusLabel,
  bidTone,
  jobStatusLabel,
  jobTone,
  tierText,
} from "@/app/(admin)/admin/(protected)/jobs/job-utils";
import { describeLoadError } from "@/lib/load-error";
import { SellerJobDetail, bidIsLive, getSellerJob, hiredTierId } from "@/lib/seller-job-api";
import styles from "../jobs.module.css";
import { useSeller } from "../../seller-context";
import { BidTierTable } from "../../bids/bid-tier-table";

/** Why the seller cannot place a bid here, or null when they can. */
function bidBlockedReason(job: SellerJobDetail): string | null {
  if (job.status !== "open_for_bidding") {
    return `This job is ${jobStatusLabel(job.status).toLowerCase()}, so it is not taking bids.`;
  }
  if (job.my_bids.some(bidIsLive)) {
    return "You already have a live bid on this job. Cancel it first if you want to bid again.";
  }
  return null;
}

export function SellerJobDetailClient({ id }: { id: number }) {
  const { handleAuthError } = useSeller();
  const [job, setJob] = useState<SellerJobDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getSellerJob(id)
      .then((detail) => {
        if (!cancelled) setJob(detail);
      })
      .catch((err) => {
        if (cancelled || handleAuthError(err)) return;
        setLoadError(
          describeLoadError(err, "This job was not found.", "Couldn't load this job. Please try again."),
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, handleAuthError]);

  if (loading) return <p className={management.stateRow}>Loading…</p>;
  if (loadError || !job) {
    return (
      <div className={detail.page}>
        <Link href="/seller/jobs" className={detail.back}>
          ← Back to the job board
        </Link>
        <p className={detail.error}>{loadError ?? "Job not found."}</p>
      </div>
    );
  }

  const blocked = bidBlockedReason(job);
  const place = [job.location.thana, job.location.city, job.location.state, job.location.country]
    .filter((p) => p != null)
    .map((p) => p.name)
    .join(", ");
  const days = job.delivery_days != null ? `${job.delivery_days} ${job.delivery_days === 1 ? "day" : "days"}` : "—";

  return (
    <div className={detail.page}>
      <Link href="/seller/jobs" className={detail.back}>
        ← Back to the job board
      </Link>

      <header className={detail.header}>
        <span className={detail.avatar} style={{ borderRadius: 16 }}>
          {job.title.trim().charAt(0).toUpperCase() || "J"}
        </span>
        <div className={detail.headerMain}>
          <h1 className={detail.name}>{job.title}</h1>
          {job.title_bn && <div className={detail.contact}>{job.title_bn}</div>}
          <div className={detail.badges}>
            <span className={`${detail.badge} ${jobTone(job.status)}`}>{jobStatusLabel(job.status)}</span>
            {job.urgent && <span className={`${detail.badge} ${detail.bRed}`}>Urgent</span>}
            <span className={`${detail.badge} ${detail.bGray}`}>{job.category.name}</span>
          </div>
        </div>
        <div className={detail.headerActions}>
          {blocked == null && (
            <Link href={`/seller/jobs/${job.id}/bid`} className={`${detail.btn} ${detail.btnPrimary}`}>
              Place a bid
            </Link>
          )}
        </div>
      </header>

      {blocked && (
        <p className={detail.notice} role="status">
          {blocked}
        </p>
      )}

      <div className={detail.stats}>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Budget</p>
          <p className={detail.statValue}>
            {job.budget ? tierText(job.budget.price, job.budget.price_type) : "—"}
          </p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Delivery</p>
          <p className={detail.statValue}>{days}</p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Bids so far</p>
          <p className={detail.statValue}>{job.bid_count}</p>
        </div>
      </div>

      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>The job</h2>
          <p className={detail.cardDesc}>What the buyer needs, and when and where.</p>
        </div>
        <dl className={detail.grid}>
          <Item label="Description" wide>
            {job.description ? <span style={{ whiteSpace: "pre-line", fontWeight: 400 }}>{job.description}</span> : ""}
          </Item>
          {job.package_includes && (
            <Item label="What is included" wide>
              <span style={{ whiteSpace: "pre-line", fontWeight: 400 }}>{job.package_includes}</span>
            </Item>
          )}
          <Item label="Needed from">{job.available_from ? formatDateTime(job.available_from) : ""}</Item>
          <Item label="Needed until">{job.available_to ? formatDateTime(job.available_to) : ""}</Item>
          <Item label="Where">{place}</Item>
          <Item label="Posted">{formatDateTime(job.created_at)}</Item>
        </dl>
      </div>

      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Your bids on this job ({job.my_bids.length})</h2>
          <p className={detail.cardDesc}>Open a bid to change the price or cancel it.</p>
        </div>
        {job.my_bids.length === 0 ? (
          <p className={detail.empty}>You have not bid on this job.</p>
        ) : (
          job.my_bids.map((bid) => (
            <div key={bid.id} className={styles.bidBlock}>
              <div className={styles.bidHead}>
                <strong>Bid #{bid.id}</strong>
                <span className={`${detail.badge} ${bidTone(bid.status)}`}>{bidStatusLabel(bid.status)}</span>
                <span className={detail.muted}>placed {formatDateTime(bid.created_at)}</span>
                <Link href={`/seller/bids/${bid.id}`} className={detail.btn}>
                  Open bid
                </Link>
              </div>
              {bid.description && <p className={styles.bidText}>{bid.description}</p>}
              <BidTierTable tiers={bid.price_tiers} hiredId={hiredTierId(bid)} />
            </div>
          ))
        )}
      </div>
    </div>
  );
}
