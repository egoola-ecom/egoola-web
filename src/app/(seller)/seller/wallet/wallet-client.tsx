"use client";

import { useEffect, useState } from "react";
import management from "@/app/(admin)/admin/(protected)/management.module.css";
import { getMyRate, getMyWallet, listMyCommissionEvents, MyRate, MyWallet } from "@/lib/seller-commission-api";
import { useCursorList } from "@/lib/use-cursor-list";

function money(v: string) {
  return Number(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const CATALOG_LABEL: Record<string, string> = { product: "Product", service: "Gig", job: "Job" };

export function WalletClient() {
  const [wallet, setWallet] = useState<MyWallet | null>(null);
  const [rates, setRates] = useState<MyRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getMyWallet(), getMyRate()])
      .then(([w, r]) => {
        setWallet(w);
        setRates(r);
      })
      .catch(() => setError("Couldn't load your wallet."))
      .finally(() => setLoading(false));
  }, []);

  const { items, loading: eventsLoading, loadingMore, error: eventsError, hasMore, loadMore } = useCursorList(
    listMyCommissionEvents, "", {},
  );

  if (loading) return <p className={management.stateRow}>Loading…</p>;
  if (error || !wallet) return <p className={management.errorBanner}>{error ?? "Something went wrong."}</p>;

  return (
    <div>
      <div className={management.pageHeading}>
        <div>
          <h1 className={management.title}>Wallet</h1>
          <p className={management.subtitle}>What you owe the platform, and what the platform owes you.</p>
        </div>
      </div>

      <div className={management.tableWrap} style={{ padding: "1.25rem", marginBottom: "1rem" }}>
        <div className={management.formGrid}>
          <div className={management.field}>
            <label className={management.label}>Due to platform (COD commission owed)</label>
            <p className={management.primaryText}>{money(wallet.due_to_platform)}</p>
          </div>
          <div className={management.field}>
            <label className={management.label}>Owed to you by the platform</label>
            <p className={management.primaryText}>{money(wallet.platform_due)}</p>
          </div>
          <div className={management.field}>
            <label className={management.label}>Total earning</label>
            <p className={management.secondaryText}>{money(wallet.total_earning)}</p>
          </div>
          <div className={management.field}>
            <label className={management.label}>Total platform commission</label>
            <p className={management.secondaryText}>{money(wallet.total_platform_commission)}</p>
          </div>
        </div>
        {wallet.last_settled_at && (
          <p className={management.secondaryText}>Last settled {new Date(wallet.last_settled_at).toLocaleString()}</p>
        )}
        {wallet.last_paid_out_at && (
          <p className={management.secondaryText}>Last paid out {new Date(wallet.last_paid_out_at).toLocaleString()}</p>
        )}
      </div>

      <div className={management.tableWrap} style={{ padding: "1.25rem", marginBottom: "1rem" }}>
        <h3 className={management.primaryText} style={{ marginBottom: "0.5rem" }}>Your commission rate</h3>
        {rates.map((r) => (
          <p key={r.catalog_type} className={management.secondaryText}>
            {CATALOG_LABEL[r.catalog_type] ?? r.catalog_type}: {r.rate_value}
            {r.rate_type === "percentage" ? "%" : ""} {r.cap_amount ? `(cap ${money(r.cap_amount)})` : ""}
            {" "}— {r.source === "seller" ? "your own rate" : "platform default"}
          </p>
        ))}
      </div>

      <h3 className={management.primaryText} style={{ marginBottom: "0.5rem" }}>Ledger</h3>
      {eventsError && <p className={management.errorBanner}>{eventsError}</p>}
      {eventsLoading ? (
        <p className={management.stateRow}>Loading…</p>
      ) : items.length === 0 ? (
        <p className={management.stateRow}>Nothing here yet.</p>
      ) : (
        <div className={management.tableWrap}>
          <table className={management.table}>
            <thead>
              <tr>
                <th>Order</th>
                <th>Catalog</th>
                <th>Kind</th>
                <th className="text-right">Commission</th>
                <th>Status</th>
                <th>When</th>
              </tr>
            </thead>
            <tbody>
              {items.map((e) => (
                <tr key={e.id}>
                  <td>{e.order_number ? `#${e.order_number}` : "—"}</td>
                  <td>{CATALOG_LABEL[e.catalog_type] ?? e.catalog_type}</td>
                  <td>{e.settlement_kind === "settled" ? "You owe platform" : "Platform owes you"}</td>
                  <td className="text-right">{money(e.commission_amount)}</td>
                  <td>{e.status === "included" ? "Settled" : "Pending"}</td>
                  <td>{new Date(e.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {hasMore && (
        <button type="button" className={management.pageButton} disabled={loadingMore} onClick={loadMore}>
          {loadingMore ? "Loading…" : "Load more"}
        </button>
      )}
    </div>
  );
}
