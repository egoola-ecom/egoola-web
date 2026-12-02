"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SellerWallet, listWallets } from "@/lib/admin-commission-api";
import { useCursorList } from "@/lib/use-cursor-list";
import { useDebounced } from "@/lib/use-debounced";
import styles from "../../management.module.css";

function money(v: string) {
  return Number(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function CommissionSellersClient() {
  const router = useRouter();
  const [searchText, setSearchText] = useState("");
  const [status, setStatus] = useState("");
  const search = useDebounced(searchText.trim(), 300);

  const { items, loading, loadingMore, error, hasMore, loadMore } = useCursorList<SellerWallet>(
    listWallets, search, { status },
  );

  return (
    <div>
      <div className={styles.pageHeading}>
        <div>
          <h1 className={styles.title}>Commission — Sellers</h1>
          <p className={styles.subtitle}>Every seller&apos;s wallet. Open one to change their rate or settle/pay out.</p>
        </div>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.toolbarLeft}>
          <input
            className={styles.searchInput}
            type="search"
            placeholder="Search by name, email or phone"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
          <select className={styles.filterSelect} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Any status</option>
            <option value="due">Something due (either way)</option>
            <option value="clear">Nothing due</option>
          </select>
        </div>
      </div>

      {error && <p className={styles.errorBanner}>{error}</p>}

      {loading ? (
        <p className={styles.stateRow}>Loading…</p>
      ) : items.length === 0 ? (
        <p className={styles.stateRow}>No sellers found.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Seller</th>
                <th className="text-right">Due to platform</th>
                <th className="text-right">Platform due</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((w) => (
                <tr key={w.id} onClick={() => router.push(`/admin/commission/sellers/${w.seller}`)} style={{ cursor: "pointer" }}>
                  <td>
                    <div className={styles.primaryText}>{w.seller_name}</div>
                    <div className={styles.secondaryText}>{w.seller_phone}</div>
                  </td>
                  <td className="text-right">{money(w.due_to_platform)}</td>
                  <td className="text-right">{money(w.platform_due)}</td>
                  <td>
                    <button type="button" className={styles.actionButton}>
                      Open
                    </button>
                  </td>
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
