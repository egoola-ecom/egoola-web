"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CommissionEvent,
  PayoutRequest,
  PayoutRequestStatus,
  approvePayoutRequest,
  listCommissionEvents,
  listPayoutRequests,
  rejectPayoutRequest,
} from "@/lib/admin-commission-api";
import { apiErrorDetail } from "@/lib/api";
import { useCursorList } from "@/lib/use-cursor-list";
import detail from "../../sellers/seller-detail.module.css";
import styles from "../../management.module.css";

function money(v: string) {
  return Number(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const STATUS_BADGE: Record<PayoutRequestStatus, string> = {
  pending: detail.bAmber,
  approved: detail.bGreen,
  rejected: detail.bRed,
};

function ApprovePanel({ request, onDone }: { request: PayoutRequest; onDone: () => void }) {
  const { items, loading, error } = useCursorList<CommissionEvent>(
    listCommissionEvents, "", { seller: String(request.seller), settlement_kind: "paid_out", selectable: "true" },
  );
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  function toggle(id: number) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const selectedTotal = items
    .filter((e) => selected.has(e.id))
    .reduce((sum, e) => sum + Number(e.seller_net_amount ?? 0), 0);

  async function approve() {
    setBusy(true);
    setActionError(null);
    try {
      await approvePayoutRequest(request.id, Array.from(selected));
      onDone();
    } catch (err) {
      setActionError(apiErrorDetail(err) ?? "Couldn't approve this request.");
    } finally {
      setBusy(false);
    }
  }

  async function reject() {
    const note = window.prompt("Why reject this request? (shown to the seller)") ?? "";
    setBusy(true);
    setActionError(null);
    try {
      await rejectPayoutRequest(request.id, note || undefined);
      onDone();
    } catch (err) {
      setActionError(apiErrorDetail(err) ?? "Couldn't reject this request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <tr>
      <td colSpan={6} style={{ background: "#fafbfa", padding: "1rem 1.25rem" }}>
        {request.notes && <p style={{ marginBottom: "0.6rem", color: "#34443b" }}>&ldquo;{request.notes}&rdquo;</p>}
        {request.attachment_url && (
          <p style={{ marginBottom: "0.6rem" }}>
            <a href={request.attachment_url} target="_blank" rel="noreferrer" className={detail.docLink}>
              Open attachment ↗
            </a>
          </p>
        )}
        {actionError && <p className={detail.error}>{actionError}</p>}
        {error && <p className={detail.error}>{error}</p>}
        {loading ? (
          <p className={detail.empty}>Loading selectable orders…</p>
        ) : items.length === 0 ? (
          <p className={detail.empty}>Nothing selectable for this seller right now (events still inside the return window).</p>
        ) : (
          <div className={detail.tableWrap}>
            <table className={detail.table}>
              <thead>
                <tr>
                  <th style={{ width: "2.5rem" }}></th>
                  <th>Order</th>
                  <th style={{ textAlign: "right" }}>Net to seller</th>
                  <th>Eligible since</th>
                </tr>
              </thead>
              <tbody>
                {items.map((e) => (
                  <tr key={e.id} style={selected.has(e.id) ? { background: "#f1faf5" } : undefined}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selected.has(e.id)}
                        onChange={() => toggle(e.id)}
                        style={{ accentColor: "#1ebf74" }}
                        aria-label={`Select order ${e.order_number ?? e.id}`}
                      />
                    </td>
                    <td style={{ fontWeight: 600 }}>{e.order_number ? `#${e.order_number}` : "—"}</td>
                    <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: 600 }}>
                      {money(e.seller_net_amount ?? "0")}
                    </td>
                    <td>{new Date(e.eligible_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.9rem" }}>
          <span style={{ color: "#78897f", fontSize: "0.85rem" }}>
            Requested {money(request.amount)} · selected {money(String(selectedTotal))}
          </span>
          <div style={{ display: "flex", gap: "0.6rem" }}>
            <button type="button" className={detail.btn} disabled={busy} onClick={reject}>
              Reject
            </button>
            <button
              type="button"
              className={styles.submitButton}
              disabled={busy || selected.size === 0}
              onClick={approve}
            >
              Approve &amp; pay out
            </button>
          </div>
        </div>
      </td>
    </tr>
  );
}

export function PayoutRequestsClient() {
  const [status, setStatus] = useState<PayoutRequestStatus | "">("pending");
  const [openId, setOpenId] = useState<number | null>(null);
  const { items, loading, loadingMore, error, hasMore, loadMore, refetch } = useCursorList<PayoutRequest>(
    listPayoutRequests, "", { status },
  );

  return (
    <div>
      <div className={styles.pageHeading}>
        <div>
          <h1 className={styles.title}>Payout Requests</h1>
          <p className={styles.subtitle}>Sellers asking to be paid out. Approve picks the real orders to cover it.</p>
        </div>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.toolbarLeft}>
          <select className={styles.filterSelect} value={status} onChange={(e) => { setStatus(e.target.value as PayoutRequestStatus | ""); setOpenId(null); }}>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="">All</option>
          </select>
        </div>
      </div>

      {error && <p className={styles.errorBanner}>{error}</p>}

      {loading ? (
        <p className={styles.stateRow}>Loading…</p>
      ) : items.length === 0 ? (
        <p className={styles.stateRow}>No requests here.</p>
      ) : (
        <div className={detail.tableWrap} style={{ background: "#fff", borderRadius: 16 }}>
          <table className={detail.table}>
            <thead>
              <tr>
                <th>Seller</th>
                <th style={{ textAlign: "right" }}>Amount</th>
                <th>Status</th>
                <th>Requested</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <>
                  <tr
                    key={r.id}
                    onClick={() => setOpenId((current) => (current === r.id ? null : r.id))}
                    style={{ cursor: "pointer" }}
                  >
                    <td>
                      <Link
                        href={`/admin/commission/sellers/${r.seller}`}
                        onClick={(e) => e.stopPropagation()}
                        style={{ fontWeight: 600, color: "#0f1f18" }}
                      >
                        {r.seller_name}
                      </Link>
                    </td>
                    <td style={{ textAlign: "right", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                      {money(r.amount)}
                    </td>
                    <td>
                      <span className={`${detail.badge} ${STATUS_BADGE[r.status]}`}>{r.status}</span>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>{new Date(r.created_at).toLocaleString()}</td>
                    <td style={{ textAlign: "right" }}>
                      {r.status === "pending" && (
                        <button type="button" className={detail.btn}>
                          {openId === r.id ? "Close" : "Review"}
                        </button>
                      )}
                    </td>
                  </tr>
                  {openId === r.id && r.status === "pending" && (
                    <ApprovePanel
                      key={`panel-${r.id}`}
                      request={r}
                      onDone={() => {
                        setOpenId(null);
                        refetch();
                      }}
                    />
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {hasMore && (
        <div style={{ display: "flex", justifyContent: "center", marginTop: "1.25rem" }}>
          <button type="button" className={detail.btn} disabled={loadingMore} onClick={loadMore}>
            {loadingMore ? "Loading…" : "Load more"}
          </button>
        </div>
      )}
    </div>
  );
}
