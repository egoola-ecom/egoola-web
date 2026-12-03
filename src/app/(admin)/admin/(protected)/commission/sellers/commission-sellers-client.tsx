"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SellerWallet, listWallets } from "@/lib/admin-commission-api";
import { useCursorList } from "@/lib/use-cursor-list";
import { useDebounced } from "@/lib/use-debounced";
import styles from "../../management.module.css";
import detail from "../../sellers/seller-detail.module.css";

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
        <div className={detail.tableWrap} style={{ background: "#fff", borderRadius: 16 }}>
          <table className={detail.table}>
            <thead>
              <tr>
                <th>Seller</th>
                <th style={{ textAlign: "right" }}>Due to platform</th>
                <th style={{ textAlign: "right" }}>Platform due</th>
                <th>Standing</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((w) => {
                const owes = Number(w.due_to_platform) > 0;
                const owed = Number(w.platform_due) > 0;
                return (
                  <tr
                    key={w.id}
                    onClick={() => router.push(`/admin/commission/sellers/${w.seller}`)}
                    style={{ cursor: "pointer" }}
                  >
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.7rem" }}>
                        <span
                          className={detail.avatar}
                          style={{ width: 36, height: 36, fontSize: "0.85rem", boxShadow: "none" }}
                        >
                          {w.seller_name.trim().charAt(0).toUpperCase() || "S"}
                        </span>
                        <div>
                          <div style={{ fontWeight: 600, color: "#0f1f18" }}>{w.seller_name}</div>
                          <div className={detail.muted}>{w.seller_phone}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: owes ? 700 : 400, color: owes ? "#b25e09" : undefined }}>
                      {money(w.due_to_platform)}
                    </td>
                    <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: owed ? 700 : 400, color: owed ? "#0d7a4b" : undefined }}>
                      {money(w.platform_due)}
                    </td>
                    <td>
                      {owes && owed ? (
                        <span className={`${detail.badge} ${detail.bAmber}`}>Both ways</span>
                      ) : owes ? (
                        <span className={`${detail.badge} ${detail.bAmber}`}>Owes platform</span>
                      ) : owed ? (
                        <span className={`${detail.badge} ${detail.bBlue}`}>Platform owes</span>
                      ) : (
                        <span className={`${detail.badge} ${detail.bGreen}`}>Settled up</span>
                      )}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button type="button" className={detail.btn}>
                        Open →
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {hasMore && (
        <div style={{ display: "flex", justifyContent: "center", marginTop: "1.25rem" }}>
          <button type="button" className={detail.btn} disabled={loadingMore} onClick={loadMore}>
            {loadingMore ? "Loading…" : "Load more sellers"}
          </button>
        </div>
      )}
    </div>
  );
}
