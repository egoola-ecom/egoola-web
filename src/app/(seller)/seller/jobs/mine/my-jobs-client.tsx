"use client";

import { useState } from "react";
import detail from "@/app/(admin)/admin/(protected)/sellers/seller-detail.module.css";
import { SellerJobCard, listMyJobs } from "@/lib/seller-job-api";
import { useCursorList } from "@/lib/use-cursor-list";
import { useListingFailure } from "../../listings/listing-status";
import { JobTable } from "../job-card";
import { LoadMore } from "../load-more";
import styles from "../jobs.module.css";

/** "My jobs": every job the seller has bid on, with a switch to only the ones
 * won (the seller's own bid is accepted or completed). */
export function MyJobsClient({ initialWon }: { initialWon: boolean }) {
  const fail = useListingFailure();
  const [won, setWon] = useState(initialWon);

  const { items, loading, loadingMore, error, hasMore, loadMore } = useCursorList<SellerJobCard>(
    listMyJobs,
    "",
    { won: won ? "true" : "" },
    20,
    fail,
  );

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <h1 className={styles.title}>My jobs</h1>
        <p className={styles.sub}>
          Jobs you have bid on. Switch to Won to see only the ones a buyer hired you for.
        </p>
      </div>

      <div className={styles.filters} role="group" aria-label="Which jobs">
        <div className={detail.segmented}>
          <button
            type="button"
            className={`${detail.segment} ${detail.segGreen}`}
            aria-pressed={!won}
            onClick={() => setWon(false)}
          >
            All I bid on
          </button>
          <button
            type="button"
            className={`${detail.segment} ${detail.segGreen}`}
            aria-pressed={won}
            onClick={() => setWon(true)}
          >
            Won
          </button>
        </div>
      </div>

      {error && <p className={detail.error}>{error}</p>}

      <JobTable
        jobs={items}
        loading={loading}
        showStatus
        emptyText={won ? "You have not won a job yet." : "You have not bid on any job yet."}
      />
      <LoadMore shown={items.length} hasMore={hasMore} loadingMore={loadingMore} onLoadMore={loadMore} />
    </div>
  );
}
