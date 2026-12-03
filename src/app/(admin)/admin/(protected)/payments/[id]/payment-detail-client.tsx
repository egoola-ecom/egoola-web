"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PAYMENT_STATUS_LABEL, PaymentStatusBadge, itemAmountText, itemRateUnit } from "@/components/order-status";
import { AdminPaymentDetail, getPayment } from "@/lib/admin-orders-api";
import { ApiError } from "@/lib/api";
import { AuthError, clearSession } from "@/lib/auth";
import { actorLabel, formatDateTime } from "../../_shared/buyer-cell";
import { formatMoney } from "../../_shared/readonly-field";
import styles from "../../management.module.css";
import detail from "../../sellers/seller-detail.module.css";
import { Item, Timeline } from "../../_shared/detail-parts";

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
    <div className={detail.page}>
      <button type="button" className={detail.back} onClick={() => router.push("/admin/payments")}>
        ← Back to Payments
      </button>

      <header className={detail.header}>
        <span className={detail.avatar} style={{ borderRadius: 16 }}>
          💳
        </span>
        <div className={detail.headerMain}>
          <h1 className={detail.name}>Payment #{payment.id}</h1>
          <div className={detail.contact}>
            <span>
              For{" "}
              <Link href={`/admin/orders/${order.id}`} className={detail.docLink}>
                Order #{order.id}
              </Link>{" "}
              · {formatDateTime(payment.created_at)}
            </span>
          </div>
          <div className={detail.badges}>
            <PaymentStatusBadge status={payment.status} />
            <span className={`${detail.badge} ${detail.bGray}`} style={{ textTransform: "capitalize" }}>
              {payment.method}
            </span>
          </div>
        </div>
        <div className={detail.headerActions}>
          <button type="button" className={detail.btn} onClick={() => router.push(`/admin/orders/${order.id}`)}>
            Open order
          </button>
        </div>
      </header>

      <div className={detail.stats}>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Amount</p>
          <p className={detail.statValue}>{formatMoney(payment.amount)}</p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Order payable</p>
          <p className={detail.statValue}>{formatMoney(order.payable)}</p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Order status</p>
          <p className={detail.statValue} style={{ textTransform: "capitalize", fontSize: "1.05rem" }}>
            {order.status.replace(/_/g, " ")}
          </p>
        </div>
      </div>

      <section className={detail.card} data-testid="payment-fields">
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Payment</h2>
          <p className={detail.cardDesc}>How and why the money moved.</p>
        </div>
        <dl className={detail.grid}>
          <Item label="Method">{payment.method}</Item>
          <Item label="Amount">{formatMoney(payment.amount)}</Item>
          <Item label="Purpose">{payment.purpose}</Item>
          <Item label="Direction">{payment.direction}</Item>
          <Item label="Gateway">{payment.gateway_slug ?? ""}</Item>
          <Item label="Gateway transaction id">{payment.gateway_txn_id ?? ""}</Item>
          {payment.notes && (
            <Item label="Note" wide>
              {payment.notes}
            </Item>
          )}
        </dl>
      </section>

      <section className={detail.card} data-testid="payment-order-summary">
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Order</h2>
          <p className={detail.cardDesc}>The order this payment belongs to.</p>
        </div>
        <div className={detail.pair}>
          <div className={detail.person} data-testid="payment-order-buyer">
            <div className={detail.personRole}>Buyer</div>
            <div className={detail.personName}>{order.buyer?.name ?? "—"}</div>
            <div className={detail.personMeta}>{order.buyer?.phone ?? "—"}</div>
          </div>
          <div className={detail.person} data-testid="payment-order-seller">
            <div className={detail.personRole}>Seller</div>
            <div className={detail.personName}>{order.seller?.name ?? "Egoola"}</div>
            <div className={detail.personMeta}>{order.seller?.phone ?? "—"}</div>
          </div>
        </div>
        <div className={detail.tableWrap} style={{ marginTop: "1rem" }}>
          <table className={detail.table} data-testid="payment-order-items">
            <thead>
              <tr>
                <th>Item</th>
                <th>Price</th>
                <th>{order.order_type === "service" ? "Duration" : "Qty"}</th>
                <th style={{ textAlign: "right" }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.id} data-testid="payment-order-item">
                  <td style={{ fontWeight: 600 }}>{item.title_snapshot}</td>
                  <td>
                    {formatMoney(item.price_snapshot)}
                    {itemRateUnit(item)}
                  </td>
                  <td>{itemAmountText(item)}</td>
                  <td style={{ textAlign: "right", fontWeight: 600 }}>{formatMoney(item.subtotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Payment history</h2>
          <p className={detail.cardDesc}>Every status change, newest first.</p>
        </div>
        <Timeline rows={payment.status_histories} labels={PAYMENT_STATUS_LABEL} testId="payment-timeline" />
      </section>

      <section className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Record</h2>
        </div>
        <dl className={detail.grid} data-testid="payment-audit">
          <Item label="Created">{formatDateTime(payment.created_at)}</Item>
          <Item label="Created by">{actorLabel(payment.creator_name, payment.creator_type)}</Item>
          <Item label="Last changed">{formatDateTime(payment.updated_at)}</Item>
          <Item label="Changed by">{actorLabel(payment.updater_name, payment.updater_type)}</Item>
        </dl>
      </section>
    </div>
  );
}
