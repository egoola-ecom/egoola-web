"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PAYMENT_STATUS_LABEL, PaymentStatusBadge } from "@/components/order-status";
import { SellerPaymentRow } from "@/lib/seller-order-api";
import { listPayments } from "@/lib/admin-orders-api";
import { useCursorList } from "@/lib/use-cursor-list";
import { useDebounced } from "@/lib/use-debounced";
import { PersonPicker } from "../_shared/person-picker";
import { formatDateTime } from "../_shared/buyer-cell";
import { formatMoney } from "../_shared/readonly-field";
import styles from "../management.module.css";

const STATUS_FILTER = ["due", "initiated", "paid", "failed", "cancelled", "partially_paid"];

/** Every order-linked payment on the platform, newest first — every attempt
 * kept (checkout, "Pay now"/gateway switch, a gateway callback, or a manual
 * mark-paid/revert — see apps.orders.services), not just the latest one per
 * order. Cursor paged ("Load more", no total). */
export function PaymentsClient() {
  const [searchText, setSearchText] = useState("");
  const [status, setStatus] = useState("");
  const [sellerId, setSellerId] = useState<number | null>(null);
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");
  const search = useDebounced(searchText.trim(), 300);

  const filters = useMemo(
    () => ({
      status,
      seller: sellerId != null ? String(sellerId) : "",
      created_from: createdFrom,
      created_to: createdTo,
    }),
    [status, sellerId, createdFrom, createdTo],
  );
  const filtersActive = Boolean(search || Object.values(filters).some(Boolean));

  const { items, loading, loadingMore, error, hasMore, loadMore, refetch } = useCursorList<SellerPaymentRow>(
    listPayments,
    search,
    filters,
  );

  function clear() {
    setSearchText("");
    setStatus("");
    setSellerId(null);
    setCreatedFrom("");
    setCreatedTo("");
  }

  return (
    <div>
      <div className={styles.pageHeading}>
        <div>
          <h1 className={styles.title}>Payments</h1>
          <p className={styles.subtitle}>
            Every payment attempt on every order — Cash on Delivery, bKash, or one a seller/admin marked paid directly.
          </p>
        </div>
        <button type="button" className={styles.actionButton} onClick={refetch} disabled={loading}>
          Refresh
        </button>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.toolbarLeft}>
          <input
            className={styles.searchInput}
            type="search"
            aria-label="Search payments"
            placeholder="Buyer name, phone, seller name, gateway txn id"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
          <select
            className={styles.filterSelect}
            aria-label="Filter by status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">All statuses</option>
            {STATUS_FILTER.map((value) => (
              <option key={value} value={value}>
                {PAYMENT_STATUS_LABEL[value]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className={styles.formGrid}>
        <PersonPicker kind="seller" label="Seller" inputId="payments-seller" value={sellerId} onChange={setSellerId} />
      </div>

      <div className={styles.toolbar}>
        <div className={styles.toolbarLeft}>
          <label className={styles.secondaryText} htmlFor="payment-date-from">
            Created from
          </label>
          <input
            id="payment-date-from"
            type="date"
            className={styles.filterSelect}
            value={createdFrom}
            max={createdTo || undefined}
            onChange={(event) => setCreatedFrom(event.target.value)}
          />
          <label className={styles.secondaryText} htmlFor="payment-date-to">
            to
          </label>
          <input
            id="payment-date-to"
            type="date"
            className={styles.filterSelect}
            value={createdTo}
            min={createdFrom || undefined}
            onChange={(event) => setCreatedTo(event.target.value)}
          />
          {filtersActive && (
            <button type="button" className={styles.actionButton} onClick={clear}>
              Clear filters
            </button>
          )}
        </div>
      </div>

      {error && <p className={styles.errorBanner}>{error}</p>}

      <div className={styles.tableWrap}>
        <table className={styles.table} data-testid="payments-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Method</th>
              <th>Status</th>
              <th>Amount</th>
              <th>Created</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className={styles.stateRow}>
                  Loading…
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className={styles.stateRow} data-testid="payments-empty">
                  {filtersActive ? "No payments match these filters." : "No payments have been made yet."}
                </td>
              </tr>
            ) : (
              items.map((payment) => (
                <tr key={payment.id} data-testid="payment-row" data-payment-id={payment.id}>
                  <td>
                    <Link href={`/admin/orders/${payment.order}`} className={styles.primaryText}>
                      Order #{payment.order}
                    </Link>
                  </td>
                  <td className={styles.secondaryText}>{payment.method}</td>
                  <td>
                    <PaymentStatusBadge status={payment.status} />
                  </td>
                  <td className={styles.primaryText}>{formatMoney(payment.amount)}</td>
                  <td className={styles.secondaryText}>{formatDateTime(payment.created_at)}</td>
                  <td>
                    <div className={styles.rowActions}>
                      <Link href={`/admin/payments/${payment.id}`} className={styles.actionButton}>
                        View
                      </Link>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className={styles.pagination}>
        <span className={styles.pageInfo}>
          {loading ? "" : `${items.length} payment${items.length === 1 ? "" : "s"} shown${hasMore ? " — more available" : ""}`}
        </span>
        <div className={styles.pageButtons}>
          <button type="button" className={styles.pageButton} disabled={!hasMore || loadingMore} onClick={loadMore}>
            {loadingMore ? "Loading…" : hasMore ? "Load more" : "No more payments"}
          </button>
        </div>
      </div>
    </div>
  );
}
