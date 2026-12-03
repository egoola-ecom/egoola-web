"use client";

import { useEffect, useState } from "react";
import management from "@/app/(admin)/admin/(protected)/management.module.css";
import {
  createMyPayoutRequest,
  getMyRate,
  getMyWallet,
  listMyCommissionEvents,
  listMyPayoutRequests,
  MyPayoutRequest,
  MyRate,
  MyWallet,
} from "@/lib/seller-commission-api";
import { useCursorList } from "@/lib/use-cursor-list";
import styles from "./wallet.module.css";

const STATUS_LABEL: Record<MyPayoutRequest["status"], string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
};

function money(v: string) {
  return Number(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const CATALOG_LABEL: Record<string, string> = { product: "Product", service: "Gig", job: "Job" };

export function WalletClient() {
  const [wallet, setWallet] = useState<MyWallet | null>(null);
  const [rates, setRates] = useState<MyRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showRequestForm, setShowRequestForm] = useState(false);
  const [requestAmount, setRequestAmount] = useState("");
  const [requestNotes, setRequestNotes] = useState("");
  const [requestFile, setRequestFile] = useState<File | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([getMyWallet(), getMyRate()])
      .then(([w, r]) => {
        setWallet(w);
        setRates(r);
      })
      .catch(() => setError("Couldn't load your wallet."))
      .finally(() => setLoading(false));
  };

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(load, []);

  const { items, loading: eventsLoading, loadingMore, error: eventsError, hasMore, loadMore } = useCursorList(
    listMyCommissionEvents, "", {},
  );

  const {
    items: requests, loading: requestsLoading, hasMore: requestsHasMore,
    loadMore: loadMoreRequests, refetch: refetchRequests,
  } = useCursorList(listMyPayoutRequests, "", {});

  async function submitRequest() {
    setRequestError(null);
    if (!requestAmount || Number(requestAmount) <= 0) {
      setRequestError("Enter an amount.");
      return;
    }
    setSubmitting(true);
    try {
      await createMyPayoutRequest({ amount: requestAmount, notes: requestNotes || undefined, attachment: requestFile });
      setShowRequestForm(false);
      setRequestAmount("");
      setRequestNotes("");
      setRequestFile(null);
      refetchRequests();
      load();
    } catch {
      setRequestError("Couldn't submit the request. Check the amount and try again.");
    } finally {
      setSubmitting(false);
    }
  }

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

      <div className={styles.tiles}>
        <div className={`${styles.tile} ${styles.tileWarn}`}>
          <p className={styles.tileLabel}>Due to platform</p>
          <p className={styles.tileValue}>{money(wallet.due_to_platform)}</p>
          <p className={styles.tileHint}>COD commission you owe</p>
        </div>
        <div className={styles.tile}>
          <p className={styles.tileLabel}>Owed to you</p>
          <p className={styles.tileValue}>{money(wallet.platform_due)}</p>
          <p className={styles.tileHint}>What the platform owes you</p>
          {Number(wallet.platform_due) > 0 && (
            <button
              type="button"
              className={management.actionButton}
              style={{ marginTop: "0.6rem" }}
              onClick={() => setShowRequestForm((v) => !v)}
            >
              Request payout
            </button>
          )}
        </div>
        <div className={styles.tile}>
          <p className={styles.tileLabel}>Total earning</p>
          <p className={styles.tileValue}>{money(wallet.total_earning)}</p>
        </div>
        <div className={styles.tile}>
          <p className={styles.tileLabel}>Total platform commission</p>
          <p className={styles.tileValue}>{money(wallet.total_platform_commission)}</p>
        </div>
      </div>
      {(wallet.last_settled_at || wallet.last_paid_out_at) && (
        <p className={styles.note}>
          {wallet.last_settled_at && <>Last settled {new Date(wallet.last_settled_at).toLocaleString()}. </>}
          {wallet.last_paid_out_at && <>Last paid out {new Date(wallet.last_paid_out_at).toLocaleString()}.</>}
        </p>
      )}

      {showRequestForm && (
        <div className={styles.card}>
          <h3 className={styles.cardTitle}>Request a payout</h3>
          {requestError && <p className={management.errorBanner}>{requestError}</p>}
          <div className={management.formGrid}>
            <div className={management.field}>
              <label className={management.label}>Amount</label>
              <input
                className={management.input}
                type="number"
                min="0.01"
                step="0.01"
                max={wallet.platform_due}
                value={requestAmount}
                onChange={(e) => setRequestAmount(e.target.value)}
                placeholder={`Up to ${money(wallet.platform_due)}`}
              />
            </div>
            <div className={management.field}>
              <label className={management.label}>Attachment (optional)</label>
              <input
                className={management.input}
                type="file"
                onChange={(e) => setRequestFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <div className={`${management.field} ${management.formGridFull}`}>
              <label className={management.label}>Notes (optional)</label>
              <input
                className={management.input}
                value={requestNotes}
                onChange={(e) => setRequestNotes(e.target.value)}
                placeholder="e.g. your bank account details"
              />
            </div>
          </div>
          <div style={{ display: "flex", gap: "0.6rem", marginTop: "0.8rem" }}>
            <button type="button" className={management.submitButton} disabled={submitting} onClick={submitRequest}>
              {submitting ? "Submitting…" : "Submit request"}
            </button>
            <button type="button" className={management.cancelButton} disabled={submitting} onClick={() => setShowRequestForm(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {requests.length > 0 && (
        <div className={styles.card}>
          <h3 className={styles.cardTitle}>Your payout requests</h3>
          {requestsLoading ? (
            <p className={management.stateRow}>Loading…</p>
          ) : (
            <div className={management.tableWrap}>
              <table className={management.table}>
                <thead>
                  <tr>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Notes</th>
                    <th>Requested</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((r) => (
                    <tr key={r.id}>
                      <td>{money(r.amount)}</td>
                      <td>{STATUS_LABEL[r.status]}</td>
                      <td>{r.status === "rejected" ? r.decision_note || "—" : r.notes || "—"}</td>
                      <td>{new Date(r.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {requestsHasMore && (
            <button type="button" className={management.pageButton} disabled={requestsLoading} onClick={loadMoreRequests}>
              Load more
            </button>
          )}
        </div>
      )}

      <div className={styles.card}>
        <h3 className={styles.cardTitle}>Your commission rate</h3>
        {rates.map((r) => (
          <div key={r.catalog_type} className={styles.rate}>
            <span className={styles.rateName}>{CATALOG_LABEL[r.catalog_type] ?? r.catalog_type}</span>
            <strong>
              {r.rate_value}
              {r.rate_type === "percentage" ? "%" : ""}
            </strong>
            {r.cap_amount && <span>(cap {money(r.cap_amount)})</span>}
            <span className={`${styles.rateTag} ${r.source === "seller" ? styles.rateTagOwn : ""}`}>
              {r.source === "seller" ? "Your own rate" : "Platform default"}
            </span>
          </div>
        ))}
      </div>

      <h3 className={styles.sectionTitle}>Ledger</h3>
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
