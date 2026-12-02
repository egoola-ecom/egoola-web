"use client";

import Link from "next/link";
import { CommissionPayment, listCommissionPayments } from "@/lib/admin-commission-api";
import { useCursorList } from "@/lib/use-cursor-list";
import styles from "../../management.module.css";

function money(v: string) {
  return Number(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function CommissionPaymentsClient() {
  const { items, loading, loadingMore, error, hasMore, loadMore } = useCursorList<CommissionPayment>(
    listCommissionPayments, "", {},
  );

  return (
    <div>
      <div className={styles.pageHeading}>
        <div>
          <h1 className={styles.title}>Commission Payments</h1>
          <p className={styles.subtitle}>Every time a seller has handed commission over to the platform.</p>
        </div>
      </div>

      {error && <p className={styles.errorBanner}>{error}</p>}

      {loading ? (
        <p className={styles.stateRow}>Loading…</p>
      ) : items.length === 0 ? (
        <p className={styles.stateRow}>No commission payments yet.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Seller</th>
                <th className="text-right">Amount</th>
                <th>Events</th>
                <th>Notes</th>
                <th>Recorded by</th>
                <th>When</th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link href={`/admin/commission/sellers/${p.seller}`}>{p.seller_name}</Link>
                  </td>
                  <td className="text-right">{money(p.amount)}</td>
                  <td>{p.commission_event_ids.length}</td>
                  <td className={styles.secondaryText}>{p.notes || "—"}</td>
                  <td>{p.creator_name}</td>
                  <td>{new Date(p.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {hasMore && (
        <button type="button" className={styles.pageButton} disabled={loadingMore} onClick={loadMore}>
          {loadingMore ? "Loading…" : "Load more"}
        </button>
      )}
    </div>
  );
}
