"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PAYMENT_STATUS_LABEL, PaymentStatusBadge, itemAmountText, itemRateUnit } from "@/components/order-status";
import { AdminPaymentDetail, getPayment } from "@/lib/admin-orders-api";
import { ApiError } from "@/lib/api";
import { AuthError, clearSession } from "@/lib/auth";
import { actorLabel, formatDateTime } from "../../_shared/buyer-cell";
import { ReadonlyField, formatMoney } from "../../_shared/readonly-field";
import styles from "../../management.module.css";

function Timeline({ rows }: { rows: AdminPaymentDetail["status_histories"] }) {
  const sorted = [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id);
  if (sorted.length === 0) return <p className={styles.secondaryText}>No history yet.</p>;
  return (
    <ul className={styles.changeLog} data-testid="payment-timeline">
      {sorted.map((row) => (
        <li key={row.id} className={styles.changeRow} data-testid="payment-timeline-row">
          <div className={styles.changeHead}>
            <strong>{PAYMENT_STATUS_LABEL[row.current_status] ?? row.current_status}</strong>
            {row.previous_status && (
              <span className={styles.secondaryText}>
                from {PAYMENT_STATUS_LABEL[row.previous_status] ?? row.previous_status}
              </span>
            )}
            <span className={styles.secondaryText}>
              {formatDateTime(row.created_at)} · {actorLabel(row.creator_name, row.creator_type)}
            </span>
          </div>
          {row.notes && (
            <div className={styles.changeBody}>
              <span>Note: {row.notes}</span>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function PaymentDetailClient({ id }: { id: number }) {
  const router = useRouter();
  const [payment, setPayment] = useState<AdminPaymentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setLoadError(null);
    getPayment(id)
      .then((detail) => {
        if (!cancelled) setPayment(detail);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof AuthError) {
          clearSession("admin");
          router.replace("/admin/login");
          return;
        }
        setLoadError(
          err instanceof ApiError && err.status === 404 ? "This payment does not exist." : "Couldn't load this payment. Please try again.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) return <p className={styles.stateRow}>Loading…</p>;
  if (loadError || !payment) {
    return (
      <div>
        <button type="button" className={styles.backLink} onClick={() => router.push("/admin/payments")}>
          ← Back to Payments
        </button>
        <p className={styles.errorBanner} data-testid="payment-load-error">
          {loadError ?? "Payment not found."}
        </p>
      </div>
    );
  }

  const order = payment.order;

  return (
    <div>
      <button type="button" className={styles.backLink} onClick={() => router.push("/admin/payments")}>
        ← Back to Payments
      </button>

      <div className={styles.pageHeading}>
        <div>
          <h1 className={styles.title}>Payment #{payment.id}</h1>
          <p className={styles.subtitle}>
            For{" "}
            <Link href={`/admin/orders/${order.id}`} className={styles.primaryText}>
              Order #{order.id}
            </Link>{" "}
            · {formatDateTime(payment.created_at)}
          </p>
          <div className={styles.detailBadgeRow}>
            <PaymentStatusBadge status={payment.status} />
          </div>
        </div>
      </div>

      <section className={styles.detailCard} data-testid="payment-fields">
        <h2 className={styles.detailCardTitle}>Payment</h2>
        <div className={styles.formGrid}>
          <ReadonlyField label="Method" value={payment.method} />
          <ReadonlyField label="Amount" value={formatMoney(payment.amount)} />
          <ReadonlyField label="Purpose" value={payment.purpose} />
          <ReadonlyField label="Direction" value={payment.direction} />
          <ReadonlyField label="Gateway" value={payment.gateway_slug ?? "—"} />
          <ReadonlyField label="Gateway transaction id" value={payment.gateway_txn_id ?? "—"} />
          {payment.notes && <ReadonlyField label="Note" value={payment.notes} />}
        </div>
      </section>

      <section className={styles.detailCard} data-testid="payment-order-summary">
        <h2 className={styles.detailCardTitle}>Order</h2>
        <div className={styles.formGrid}>
          <div data-testid="payment-order-buyer">
            <span className={styles.label}>Buyer</span>
            <p className={styles.primaryText}>{order.buyer?.name ?? "—"}</p>
            <p className={styles.secondaryText}>{order.buyer?.phone ?? "—"}</p>
          </div>
          <div data-testid="payment-order-seller">
            <span className={styles.label}>Seller</span>
            <p className={styles.primaryText}>{order.seller?.name ?? "Egoola"}</p>
            <p className={styles.secondaryText}>{order.seller?.phone ?? "—"}</p>
          </div>
          <ReadonlyField label="Order status" value={order.status} />
          <ReadonlyField label="Payable" value={formatMoney(order.payable)} />
        </div>
        <div className={styles.tableWrap} style={{ marginTop: "0.9rem" }}>
          <table className={styles.table} data-testid="payment-order-items">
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
                  <td className={styles.primaryText}>{item.title_snapshot}</td>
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
      </section>

      <section className={styles.detailCard}>
        <h2 className={styles.detailCardTitle}>Payment history</h2>
        <Timeline rows={payment.status_histories} />
      </section>

      <section className={styles.detailCard}>
        <h2 className={styles.detailCardTitle}>Record</h2>
        <div className={styles.formGrid} data-testid="payment-audit">
          <ReadonlyField label="Created" value={formatDateTime(payment.created_at)} />
          <ReadonlyField label="Created by" value={actorLabel(payment.creator_name, payment.creator_type)} />
          <ReadonlyField label="Last changed" value={formatDateTime(payment.updated_at)} />
          <ReadonlyField label="Changed by" value={actorLabel(payment.updater_name, payment.updater_type)} />
        </div>
      </section>
    </div>
  );
}
