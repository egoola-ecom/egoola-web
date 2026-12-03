"use client";

import { useState } from "react";
import Link from "next/link";
import detail from "@/app/(admin)/admin/(protected)/sellers/seller-detail.module.css";
import { formatDateTime } from "@/app/(admin)/admin/(protected)/catalog/listings/listing-utils";
import {
  BID_STATUS_OPTIONS,
  bidStatusLabel,
  bidTone,
  jobStatusLabel,
  tierText,
} from "@/app/(admin)/admin/(protected)/jobs/job-utils";
import { SellerBid, listMyBids } from "@/lib/seller-job-api";
import { useCursorList } from "@/lib/use-cursor-list";
import { useListingFailure } from "../listings/listing-status";
import { LoadMore } from "../jobs/load-more";
import styles from "../jobs/jobs.module.css";

const SORT_OPTIONS = [
  { value: "-created_at", label: "Newest first" },
  { value: "created_at", label: "Oldest first" },
  { value: "-updated_at", label: "Recently changed" },
];

/** "My bids": every bid the seller placed, any status, one row each (a job
 * bid on twice shows twice). Cursor paged. */
export function MyBidsClient() {
  const fail = useListingFailure();
  const [status, setStatus] = useState("");
  const [ordering, setOrdering] = useState("-created_at");

  const { items, loading, loadingMore, error, hasMore, loadMore } = useCursorList<SellerBid>(
    listMyBids,
    "",
    { status, ordering },
    20,
    fail,
  );

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <h1 className={styles.title}>My bids</h1>
        <p className={styles.sub}>Every bid you have placed, whether it won or not.</p>
      </div>

      <div className={styles.filters}>
        <select
          className={styles.control}
          aria-label="Filter by status"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">All statuses</option>
          {BID_STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <select
          className={styles.control}
          aria-label="Sort bids"
          value={ordering}
          onChange={(event) => setOrdering(event.target.value)}
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {error && <p className={detail.error}>{error}</p>}

      <div className={detail.tableWrap}>
        <table className={detail.table}>
          <thead>
            <tr>
              <th>Job</th>
              <th>Status</th>
              <th>My quote</th>
              <th>Placed</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className={detail.empty}>
                  Loading…
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={5} className={detail.empty}>
                  {status ? (
                    "No bids with this status."
                  ) : (
                    <>
                      You have not placed a bid yet.{" "}
                      <Link href="/seller/jobs" className={styles.link}>
                        Browse the job board
                      </Link>
                      .
                    </>
                  )}
                </td>
              </tr>
            ) : (
              items.map((bid) => (
                <tr key={bid.id}>
                  <td>
                    <Link href={`/seller/jobs/${bid.job.id}`} className={styles.rowTitle}>
                      {bid.job.title}
                    </Link>
                    <div className={styles.rowMeta}>Job: {jobStatusLabel(bid.job.status)}</div>
                  </td>
                  <td>
                    <span className={`${detail.badge} ${bidTone(bid.status)}`}>{bidStatusLabel(bid.status)}</span>
                  </td>
                  <td className={styles.money}>
                    {bid.price_tiers.map((t) => tierText(t.price, t.price_type)).join(" · ")}
                  </td>
                  <td>{formatDateTime(bid.created_at)}</td>
                  <td>
                    <Link href={`/seller/bids/${bid.id}`} className={detail.btn}>
                      View
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <LoadMore shown={items.length} hasMore={hasMore} loadingMore={loadingMore} onLoadMore={loadMore} />
    </div>
  );
}
