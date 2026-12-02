"use client";

import Link from "next/link";
import { Withdrawal, listWithdrawals } from "@/lib/admin-commission-api";
import { useCursorList } from "@/lib/use-cursor-list";
import styles from "../../management.module.css";

function money(v: string) {
  return Number(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function CommissionWithdrawalsClient() {
  const { items, loading, loadingMore, error, hasMore, loadMore } = useCursorList<Withdrawal>(listWithdrawals, "", {});

  return (
    <div>
      <div className={styles.pageHeading}>
        <div>
          <h1 className={styles.title}>Withdrawals</h1>
          <p className={styles.subtitle}>Every time the platform has handed money over to a seller.</p>
        </div>
      </div>

      {error && <p className={styles.errorBanner}>{error}</p>}

      {loading ? (
        <p className={styles.stateRow}>Loading…</p>
      ) : items.length === 0 ? (
        <p className={styles.stateRow}>No withdrawals yet.</p>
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
              {items.map((w) => (
                <tr key={w.id}>
                  <td>
                    <Link href={`/admin/commission/sellers/${w.seller}`}>{w.seller_name}</Link>
                  </td>
                  <td className="text-right">{money(w.amount)}</td>
                  <td>{w.commission_event_ids.length}</td>
                  <td className={styles.secondaryText}>{w.notes || "—"}</td>
                  <td>{w.creator_name}</td>
                  <td>{new Date(w.created_at).toLocaleString()}</td>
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
