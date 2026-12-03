import Link from "next/link";
import type { SellerJobCard } from "@/lib/seller-job-api";
import detail from "@/app/(admin)/admin/(protected)/sellers/seller-detail.module.css";
import { formatDateTime } from "@/app/(admin)/admin/(protected)/catalog/listings/listing-utils";
import { jobStatusLabel, jobTone, tierText } from "@/app/(admin)/admin/(protected)/jobs/job-utils";
import styles from "./jobs.module.css";

/** One row of the job board or of "My jobs": the title, the budget, how soon
 * it must be done, how many bids it has and how many of them are the seller's
 * own. */
export function JobTable({
  jobs,
  loading,
  emptyText,
  showStatus,
}: {
  jobs: SellerJobCard[];
  loading: boolean;
  emptyText: React.ReactNode;
  /** The board only lists open jobs, so it needs no status column. */
  showStatus: boolean;
}) {
  const cols = showStatus ? 6 : 5;
  return (
    <div className={detail.tableWrap}>
      <table className={detail.table}>
        <thead>
          <tr>
            <th>Job</th>
            <th>Budget</th>
            <th>Delivery</th>
            {showStatus && <th>Status</th>}
            <th>Bids</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr>
              <td colSpan={cols} className={detail.empty}>
                Loading…
              </td>
            </tr>
          ) : jobs.length === 0 ? (
            <tr>
              <td colSpan={cols} className={detail.empty}>
                {emptyText}
              </td>
            </tr>
          ) : (
            jobs.map((job) => (
              <tr key={job.id}>
                <td>
                  <Link href={`/seller/jobs/${job.id}`} className={styles.rowTitle}>
                    {job.title}
                  </Link>
                  {job.title_bn && <div className={styles.rowMeta}>{job.title_bn}</div>}
                  <div className={styles.rowMeta}>
                    {job.category.name} · posted {formatDateTime(job.created_at)}
                  </div>
                </td>
                <td className={styles.money}>
                  {job.budget ? tierText(job.budget.price, job.budget.price_type) : "—"}
                </td>
                <td>
                  <div className={styles.stack}>
                    {job.delivery_days != null ? (
                      <span>
                        {job.delivery_days} {job.delivery_days === 1 ? "day" : "days"}
                      </span>
                    ) : (
                      "—"
                    )}
                    {job.urgent && <span className={`${detail.badge} ${detail.bRed}`}>Urgent</span>}
                  </div>
                </td>
                {showStatus && (
                  <td>
                    <span className={`${detail.badge} ${jobTone(job.status)}`}>{jobStatusLabel(job.status)}</span>
                  </td>
                )}
                <td>
                  <div>
                    {job.bid_count} {job.bid_count === 1 ? "bid" : "bids"}
                  </div>
                  {job.my_bid_count > 0 && (
                    <span className={`${detail.badge} ${detail.bBlue}`}>
                      You bid {job.my_bid_count} {job.my_bid_count === 1 ? "time" : "times"}
                    </span>
                  )}
                </td>
                <td>
                  <Link href={`/seller/jobs/${job.id}`} className={detail.btn}>
                    View
                  </Link>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
