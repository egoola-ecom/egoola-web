"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import management from "@/app/(admin)/admin/(protected)/management.module.css";
import { ReadonlyField, formatMoney } from "@/app/(admin)/admin/(protected)/_shared/readonly-field";
import { formatDateTime } from "@/app/(admin)/admin/(protected)/catalog/listings/listing-utils";
import { describeLoadError } from "@/lib/load-error";
import { SellerPaymentDetail, getSellerPayment } from "@/lib/seller-order-api";
import shell from "../../../seller-shell.module.css";
import { useSeller } from "../../seller-context";
import { PAYMENT_STATUS_LABEL, PaymentStatusBadge, itemAmountText, itemRateUnit } from "@/components/order-status";

function Timeline({ rows }: { rows: SellerPaymentDetail["status_histories"] }) {
  const sorted = [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id);
  return (
    <ul className={management.changeLog} data-testid="payment-timeline">
      {sorted.map((row) => (
        <li key={row.id} className={management.changeRow} data-testid="payment-timeline-row">
          <div className={management.changeHead}>
            <strong>{PAYMENT_STATUS_LABEL[row.current_status] ?? row.current_status}</strong>
            {row.previous_status && (
              <span className={management.secondaryText}>
                from {PAYMENT_STATUS_LABEL[row.previous_status] ?? row.previous_status}
              </span>
            )}
            <span className={management.secondaryText}>
              {formatDateTime(row.created_at)}
              {row.creator_name ? ` · ${row.creator_name}` : ""}
            </span>
          </div>
          {row.notes && (
            <div className={management.changeBody}>
              <span>Note: {row.notes}</span>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function PaymentDetailClient({ id }: { id: number }) {
  const { handleAuthError } = useSeller();
  const [payment, setPayment] = useState<SellerPaymentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setPayment(await getSellerPayment(id));
      setLoadError(null);
    } catch (err) {
      if (handleAuthError(err)) return;
      setLoadError(describeLoadError(err, "This payment was not found.", "Couldn't load this payment. Please try again."));
    } finally {
      setLoading(false);
    }
  }, [id, handleAuthError]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  if (loading) return <p className={management.stateRow}>Loading…</p>;
  if (loadError || !payment) {
    return (
      <div>
        <Link href="/seller/payments" className={management.backLink}>
          ← Back to payments
        </Link>
        <p className={management.errorBanner} data-testid="payment-load-error">
          {loadError ?? "Payment not found."}
        </p>
      </div>
    );
  }

  const order = payment.order;

  return (
    <div>
      <Link href="/seller/payments" className={management.backLink}>
        ← Back to payments
      </Link>

      <div className={management.detailHeader}>
        <div className={management.detailHeaderInfo}>
          <h1 className={shell.pageTitle}>Payment #{payment.id}</h1>
          <p className={management.subtitle}>
            For{" "}
            <Link href={`/seller/orders/${order.id}`} className={management.primaryText}>
              Order #{order.id}
            </Link>{" "}
            · {formatDateTime(payment.created_at)}
          </p>
          <div className={management.detailBadgeRow}>
            <PaymentStatusBadge status={payment.status} />
          </div>
        </div>
      </div>

      <div className={management.detailCard} data-testid="payment-fields">
        <h2 className={management.detailCardTitle}>Payment</h2>
        <div className={management.formGrid}>
          <ReadonlyField label="Method" value={payment.method} />
          <ReadonlyField label="Amount" value={formatMoney(payment.amount)} />
          <ReadonlyField label="Purpose" value={payment.purpose} />
          <ReadonlyField label="Gateway" value={payment.gateway_slug ?? "—"} />
          <ReadonlyField label="Gateway transaction id" value={payment.gateway_txn_id ?? "—"} />
          {payment.notes && <ReadonlyField label="Note" value={payment.notes} />}
        </div>
      </div>

      <div className={management.detailCard} data-testid="payment-order-summary">
        <h2 className={management.detailCardTitle}>Order</h2>
        <div className={management.formGrid}>
          <ReadonlyField label="Buyer" value={order.buyer?.name ?? "—"} />
          <ReadonlyField label="Buyer phone" value={order.buyer?.phone ?? "—"} />
          <ReadonlyField label="Order status" value={order.status} />
          <ReadonlyField label="To collect" value={formatMoney(order.payable)} />
        </div>
        <div className={management.tableWrap} style={{ marginTop: "0.9rem" }}>
          <table className={management.table} data-testid="payment-order-items">
            <thead>
              <tr>
                <th>Item</th>
                <th>Price</th>
                <th>{order.order_type === "service" ? "Duration" : "Qty"}</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.id} data-testid="payment-order-item">
                  <td className={management.primaryText}>{item.title_snapshot}</td>
                  <td>
                    {formatMoney(item.price_snapshot)}
                    {itemRateUnit(item)}
                  </td>
                  <td>{itemAmountText(item)}</td>
                  <td>{formatMoney(item.subtotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className={management.detailCard}>
        <h2 className={management.detailCardTitle}>Payment history</h2>
        <Timeline rows={payment.status_histories} />
      </div>
    </div>
  );
}
