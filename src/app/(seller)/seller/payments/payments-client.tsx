"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import management from "@/app/(admin)/admin/(protected)/management.module.css";
import { formatDateTime } from "@/app/(admin)/admin/(protected)/catalog/listings/listing-utils";
import { formatMoney } from "@/app/(admin)/admin/(protected)/_shared/readonly-field";
import { SellerPaymentRow, listSellerPayments } from "@/lib/seller-order-api";
import { useCursorList } from "@/lib/use-cursor-list";
import { useDebounced } from "@/lib/use-debounced";
import shell from "../../seller-shell.module.css";
import ox from "../orders/orders.module.css";
import { useListingFailure } from "../listings/listing-status";
import { LoadMore } from "../jobs/load-more";
import { PAYMENT_STATUS_LABEL, PaymentStatusBadge } from "@/components/order-status";

const STATUS_FILTER = ["due", "initiated", "paid", "failed", "cancelled", "partially_paid"];

/** Every payment ever made on one of my orders, newest first — every attempt
 * kept (see "Pay now"/"Mark as paid"), not just the latest one per order.
 * Cursor paged ("Load more"), so there is no total count. */
export function PaymentsClient() {
  const fail = useListingFailure();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const searchTerm = useDebounced(search.trim(), 300);
  const filters = useMemo(() => ({ status, created_from: from, created_to: to }), [status, from, to]);

  const { items, loading, loadingMore, error, hasMore, loadMore, refetch } = useCursorList<SellerPaymentRow>(
    listSellerPayments,
    searchTerm,
    filters,
    20,
    fail,
  );

  const anyFilter = Boolean(searchTerm || status || from || to);

  function clear() {
    setSearch("");
    setStatus("");
    setFrom("");
    setTo("");
  }

  return (
    <div>
      <div className={management.pageHeading}>
        <div>
          <h1 className={shell.pageTitle}>Payments</h1>
          <p className={shell.pageText} style={{ marginBottom: 0 }}>
            Every payment attempt on your orders — Cash on Delivery, bKash, or one you marked paid yourself.
          </p>
        </div>
        <button type="button" className={management.actionButton} onClick={refetch} disabled={loading}>
          Refresh
        </button>
      </div>

      <div className={ox.chips} data-testid="status-chips">
        {[["", "All"], ...STATUS_FILTER.map((v) => [v, PAYMENT_STATUS_LABEL[v]])].map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={`${ox.chip} ${status === value ? ox.chipOn : ""}`}
            onClick={() => setStatus(value)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className={management.toolbar}>
        <div className={management.toolbarLeft}>
          <input
            className={management.searchInput}
            type="search"
            aria-label="Search payments"
            placeholder="Buyer name, phone, gateway txn id, method"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <select
            className={management.filterSelect}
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
          <label className={management.secondaryText}>
            From{" "}
            <input
              type="date"
              className={management.filterSelect}
              aria-label="Created from"
              value={from}
              max={to || undefined}
              onChange={(event) => setFrom(event.target.value)}
            />
          </label>
          <label className={management.secondaryText}>
            To{" "}
            <input
              type="date"
              className={management.filterSelect}
              aria-label="Created to"
              value={to}
              min={from || undefined}
              onChange={(event) => setTo(event.target.value)}
            />
          </label>
          {anyFilter && (
            <button type="button" className={management.actionButton} onClick={clear}>
              Clear filters
            </button>
          )}
        </div>
      </div>

      {error && <p className={management.errorBanner}>{error}</p>}

      <div className={management.tableWrap}>
        <table className={management.table} data-testid="payments-table">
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
                <td colSpan={6} className={management.stateRow}>
                  Loading…
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className={management.stateRow} data-testid="payments-empty">
                  {anyFilter ? "No payments match these filters." : "No payments yet."}
                </td>
              </tr>
            ) : (
              items.map((payment) => (
                <tr key={payment.id} data-testid="payment-row" data-payment-id={payment.id}>
                  <td>
                    <Link href={`/seller/orders/${payment.order}`} className={ox.orderLink}>
                      Order #{payment.order}
                    </Link>
                  </td>
                  <td className={management.secondaryText}>{payment.method}</td>
                  <td>
                    <PaymentStatusBadge status={payment.status} />
                  </td>
                  <td className={ox.money}>{formatMoney(payment.amount)}</td>
                  <td className={management.secondaryText}>{formatDateTime(payment.created_at)}</td>
                  <td>
                    <div className={management.rowActions}>
                      <Link href={`/seller/payments/${payment.id}`} className={management.actionButton}>
                        View Details
                      </Link>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <LoadMore shown={items.length} hasMore={hasMore} loadingMore={loadingMore} onLoadMore={loadMore} />
    </div>
  );
}
