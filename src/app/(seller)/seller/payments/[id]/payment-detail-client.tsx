"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import management from "@/app/(admin)/admin/(protected)/management.module.css";
import detail from "@/app/(admin)/admin/(protected)/sellers/seller-detail.module.css";
import { Item, Timeline } from "@/app/(admin)/admin/(protected)/_shared/detail-parts";
import { formatMoney } from "@/app/(admin)/admin/(protected)/_shared/readonly-field";
import { formatDateTime } from "@/app/(admin)/admin/(protected)/catalog/listings/listing-utils";
import { describeLoadError } from "@/lib/load-error";
import { SellerPaymentDetail, getSellerPayment } from "@/lib/seller-order-api";
import { useSeller } from "../../seller-context";
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL, PaymentStatusBadge, itemAmountText, itemRateUnit } from "@/components/order-status";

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
    <div className={detail.page}>
      <Link href="/seller/payments" className={detail.back}>
        ← Back to payments
      </Link>

      <header className={detail.header}>
        <span className={detail.avatar} style={{ borderRadius: 16 }}>
          💳
        </span>
        <div className={detail.headerMain}>
          <h1 className={detail.name}>Payment #{payment.id}</h1>
          <div className={detail.contact}>
            <span>
              For{" "}
              <Link href={`/seller/orders/${order.id}`} style={{ color: "#0d7a4b", fontWeight: 600 }}>
                Order #{order.id}
              </Link>{" "}
              · {formatDateTime(payment.created_at)}
            </span>
          </div>
          <div className={detail.badges}>
            <PaymentStatusBadge status={payment.status} />
          </div>
        </div>
      </header>

      <div className={detail.stats}>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Amount</p>
          <p className={detail.statValue}>{formatMoney(payment.amount)}</p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Method</p>
          <p className={detail.statValue} style={{ fontSize: "1rem" }}>
            {payment.method}
          </p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Order total to collect</p>
          <p className={detail.statValue}>{formatMoney(order.payable)}</p>
        </div>
      </div>

      <section className={detail.card} data-testid="payment-fields">
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Payment</h2>
          <p className={detail.cardDesc}>How this payment was made.</p>
        </div>
        <dl className={detail.grid}>
          <Item label="Method">{payment.method}</Item>
          <Item label="Amount">{formatMoney(payment.amount)}</Item>
          <Item label="Purpose">{payment.purpose}</Item>
          <Item label="Gateway">{payment.gateway_slug ?? ""}</Item>
          <Item label="Gateway transaction id" wide>
            {payment.gateway_txn_id ?? ""}
          </Item>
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
        <dl className={detail.grid}>
          <Item label="Buyer">{order.buyer?.name ?? ""}</Item>
          <Item label="Buyer phone">{order.buyer?.phone ?? ""}</Item>
          <Item label="Order status">{ORDER_STATUS_LABEL[order.status] ?? order.status}</Item>
          <Item label="To collect">{formatMoney(order.payable)}</Item>
        </dl>
        <div className={detail.tableWrap} style={{ marginTop: "1.1rem" }}>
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
        <Timeline rows={payment.status_histories as never} labels={PAYMENT_STATUS_LABEL} testId="payment-timeline" />
      </section>
    </div>
  );
}
