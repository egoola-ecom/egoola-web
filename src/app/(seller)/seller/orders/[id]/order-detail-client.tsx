"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import management from "@/app/(admin)/admin/(protected)/management.module.css";
import detail from "@/app/(admin)/admin/(protected)/sellers/seller-detail.module.css";
import { Item, Timeline } from "@/app/(admin)/admin/(protected)/_shared/detail-parts";
import { formatMoney } from "@/app/(admin)/admin/(protected)/_shared/readonly-field";
import { formatDateTime } from "@/app/(admin)/admin/(protected)/catalog/listings/listing-utils";
import { Modal } from "@/components/modal";
import { placeText } from "@/lib/buyer/buyer-addresses-api";
import { ApiError } from "@/lib/api";
import { describeLoadError } from "@/lib/load-error";
import {
  OrderMove,
  SellerOrder,
  canMarkPaid,
  getSellerOrder,
  moveSellerOrder,
  nextMoves,
  setSellerOrderPaid,
} from "@/lib/seller-order-api";
import { parseFieldErrors } from "@/lib/use-managed-list";
import { useListingFailure } from "../../listings/listing-status";
import { useSeller } from "../../seller-context";
import {
  ORDER_STATUS_LABEL,
  OrderStatusBadge,
  itemAmountText,
  itemRateUnit,
  PAYMENT_STATUS_LABEL,
  PaymentStatusBadge,
} from "@/components/order-status";

/** What the seller needs to know about where the order stands. */
function standing(order: SellerOrder): string | null {
  switch (order.status) {
    case "pending":
      return "A buyer is waiting. Accept the order to start, or reject it with a reason.";
    case "accepted":
      return "You accepted this order. Start preparing it when you are ready.";
    case "in_progress":
      return "You are preparing this order. Mark it as shipped when it leaves.";
    case "shipped":
      return "This order is on its way. Mark it as delivered when it arrives.";
    case "delivered":
      return "This order was delivered and the payment is collected.";
    case "rejected":
      return "You rejected this order. Nothing more can be done with it.";
    case "cancelled":
      return "The buyer cancelled this order. Nothing more can be done with it.";
    default:
      return null;
  }
}

function errorText(err: unknown): string {
  const { fieldErrors, message } = parseFieldErrors(err);
  return (
    fieldErrors.reason?.[0] ??
    fieldErrors.status?.[0] ??
    fieldErrors.detail?.[0] ??
    Object.values(fieldErrors)[0]?.[0] ??
    message ??
    "Something went wrong. Please try again."
  );
}

export function OrderDetailClient({ id }: { id: number }) {
  const fail = useListingFailure();
  const { handleAuthError } = useSeller();
  const [order, setOrder] = useState<SellerOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [moving, setMoving] = useState<OrderMove | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [markingPaid, setMarkingPaid] = useState(false);
  const [markPaidError, setMarkPaidError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setOrder(await getSellerOrder(id));
      setLoadError(null);
    } catch (err) {
      if (handleAuthError(err)) return;
      setLoadError(
        describeLoadError(err, "This order was not found.", "Couldn't load this order. Please try again."),
      );
    } finally {
      setLoading(false);
    }
  }, [id, handleAuthError]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  function open(move: OrderMove) {
    setDialogError(null);
    setReason("");
    setNotice(null);
    setMoving(move);
  }

  async function confirm(event: React.FormEvent) {
    event.preventDefault();
    if (!moving || busy) return;
    if (moving.to === "rejected" && !reason.trim()) return;
    setBusy(true);
    setDialogError(null);
    try {
      // The answer is the whole order: replace it, never merge.
      setOrder(await moveSellerOrder(id, moving.to, reason));
      setMoving(null);
    } catch (err) {
      if (fail(err) == null) return;
      if (err instanceof ApiError && err.status === 400 && moving.to !== "rejected") {
        // Most likely the order moved on (the buyer cancelled) while this page
        // was open: say so, and show the order as it really is now.
        setMoving(null);
        setNotice(errorText(err));
        await load();
      } else if (err instanceof ApiError && err.status === 404) {
        setMoving(null);
        setLoadError("This order was not found.");
      } else {
        setDialogError(errorText(err));
      }
    } finally {
      setBusy(false);
    }
  }

  async function markPaid() {
    if (markingPaid) return;
    setMarkingPaid(true);
    setMarkPaidError(null);
    try {
      setOrder(await setSellerOrderPaid(id));
    } catch (err) {
      if (fail(err) == null) return;
      setMarkPaidError(errorText(err));
    } finally {
      setMarkingPaid(false);
    }
  }

  const backHref = order?.order_type === "service" ? "/seller/orders/gigs" : "/seller/orders";

  if (loading) return <p className={management.stateRow}>Loading…</p>;
  if (loadError || !order) {
    return (
      <div>
        <Link href={backHref} className={management.backLink}>
          ← Back to orders
        </Link>
        <p className={management.errorBanner} data-testid="order-load-error">
          {loadError ?? "Order not found."}
        </p>
      </div>
    );
  }

  const moves = nextMoves(order.status);
  const text = standing(order);
  const place = order.address ? placeText(order.address) : "";
  const reasonShown =
    order.status === "rejected" ? order.rejected_reason : order.status === "cancelled" ? order.cancelled_reason : null;
  const typeLabel = order.order_type === "service" ? "Gig" : "Product";

  return (
    <div className={detail.page}>
      <Link href={backHref} className={detail.back}>
        ← Back to orders
      </Link>

      <header className={detail.header}>
        <span className={detail.avatar} style={{ borderRadius: 16 }}>
          🧾
        </span>
        <div className={detail.headerMain}>
          <h1 className={detail.name}>Order #{order.id}</h1>
          <div className={detail.contact}>
            {typeLabel} order · placed {formatDateTime(order.created_at)}
          </div>
          <div className={detail.badges}>
            <OrderStatusBadge status={order.status} />
            <PaymentStatusBadge status={order.payment_status} />
          </div>
        </div>
        {moves.length > 0 && (
          <div className={detail.headerActions} data-testid="order-moves">
            {moves.map((move) => (
              <button
                key={move.to}
                type="button"
                className={`${detail.btn} ${move.danger ? detail.btnOutlineDanger : detail.btnPrimary}`}
                data-testid={`move-${move.to}`}
                onClick={() => open(move)}
              >
                {move.label}
              </button>
            ))}
          </div>
        )}
      </header>

      <div className={detail.stats}>
        <div className={detail.stat}>
          <p className={detail.statLabel}>To collect</p>
          <p className={detail.statValue}>{formatMoney(order.payable)}</p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Items</p>
          <p className={detail.statValue}>{order.items.length}</p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Expected delivery</p>
          <p className={detail.statValue} style={{ fontSize: "1rem" }}>
            {order.expected_delivery_at ? formatDateTime(order.expected_delivery_at) : "—"}
          </p>
        </div>
      </div>

      {notice && (
        <p className={detail.error} role="alert" data-testid="order-notice">
          {notice}
        </p>
      )}
      {text && (
        <div className={detail.banner} role="status" data-testid="order-standing">
          <span>{text}</span>
        </div>
      )}
      {reasonShown && (
        <div className={detail.banner} data-testid="order-reason">
          <span>
            {order.status === "rejected" ? "Rejected" : "Cancelled"}: {reasonShown}
          </span>
        </div>
      )}

      <section className={detail.card} data-testid="order-buyer">
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Buyer</h2>
          <p className={detail.cardDesc}>Who placed this order.</p>
        </div>
        <div className={detail.person}>
          <div className={detail.personName}>{order.buyer?.name ?? "—"}</div>
          <div className={detail.personMeta}>
            {[order.buyer?.phone, order.buyer?.email].filter(Boolean).join(" · ") || "—"}
          </div>
          {order.buyer?.status && <div className={detail.personMeta}>Account {order.buyer.status}</div>}
        </div>
      </section>

      <section className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Items</h2>
          <p className={detail.cardDesc}>What was ordered, as priced at the time.</p>
        </div>
        <div className={detail.tableWrap}>
          <table className={detail.table} data-testid="order-items">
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
                <tr key={item.id} data-testid="order-item">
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
        <div className={detail.totals} data-testid="order-money">
          <div className={detail.totalRow}>
            <span>Subtotal</span>
            <span>{formatMoney(order.subtotal)}</span>
          </div>
          <div className={detail.totalRow}>
            <span>Delivery</span>
            <span>{formatMoney(order.delivery_cost)}</span>
          </div>
          <div className={detail.totalRow}>
            <span>Discount</span>
            <span>− {formatMoney(order.discount)}</span>
          </div>
          <div className={`${detail.totalRow} ${detail.totalRowStrong}`}>
            <span>To collect</span>
            <span>{formatMoney(order.payable)}</span>
          </div>
        </div>
      </section>

      {order.address && (
        <section className={detail.card} data-testid="order-address">
          <div className={detail.cardHead}>
            <h2 className={detail.cardTitle}>Delivery address</h2>
            <p className={detail.cardDesc}>Where the order goes.</p>
          </div>
          <dl className={detail.grid}>
            <Item label="Recipient">{order.address.name}</Item>
            <Item label="Phone">{order.address.phone}</Item>
            <Item label="Zip">{order.address.zip ?? ""}</Item>
            <Item label="Address" wide>
              {[order.address.address_line1, order.address.address_line2].filter(Boolean).join(", ")}
            </Item>
            <Item label="Area" wide>
              {place}
            </Item>
          </dl>
        </section>
      )}

      {order.payments.length > 0 && (
        <section className={detail.card} data-testid="order-payments">
          <div
            className={detail.cardHead}
            style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap" }}
          >
            <div>
              <h2 className={detail.cardTitle}>Payments</h2>
              <p className={detail.cardDesc}>Money collected for this order.</p>
            </div>
            {canMarkPaid(order) && (
              <button
                type="button"
                className={`${detail.btn} ${detail.btnPrimary}`}
                data-testid="mark-paid"
                disabled={markingPaid}
                onClick={() => void markPaid()}
              >
                {markingPaid ? "Marking…" : "Mark as paid"}
              </button>
            )}
          </div>
          {markPaidError && (
            <p className={detail.error} role="alert" data-testid="mark-paid-error">
              {markPaidError}
            </p>
          )}
          {order.payments.map((payment) => (
            <div key={payment.id} className={detail.subCard} data-testid="order-payment-row">
              <dl className={detail.grid}>
                <Item label="Method">{payment.method}</Item>
                <Item label="Amount">{formatMoney(payment.amount)}</Item>
                <Item label="Status">
                  <PaymentStatusBadge status={payment.status} />
                </Item>
              </dl>
              <div className={detail.section} style={{ marginTop: "1.1rem", paddingTop: "1.1rem" }}>
                <h3 className={detail.sectionTitle}>Payment history</h3>
                <Timeline
                  rows={payment.status_histories as never}
                  labels={PAYMENT_STATUS_LABEL}
                  testId={`payment-timeline-${payment.id}`}
                />
              </div>
            </div>
          ))}
        </section>
      )}

      <section className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Order history</h2>
          <p className={detail.cardDesc}>Every status change, newest first.</p>
        </div>
        <Timeline rows={order.status_histories as never} labels={ORDER_STATUS_LABEL} testId="order-timeline" />
      </section>

      {moving && (
        <Modal title={moving.label} onClose={() => !busy && setMoving(null)}>
          <form onSubmit={confirm}>
            <p className={management.fieldHint}>{moving.effect}</p>
            {moving.to === "rejected" && (
              <div className={management.field}>
                <label className={management.label} htmlFor="reject-reason">
                  Reason (the buyer sees this)
                </label>
                <textarea
                  id="reject-reason"
                  className={management.textarea}
                  rows={3}
                  maxLength={500}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </div>
            )}
            {dialogError && (
              <p className={management.fieldError} data-testid="move-error">
                {dialogError}
              </p>
            )}
            <div className={management.formActions}>
              <button type="button" className={management.cancelButton} onClick={() => setMoving(null)} disabled={busy}>
                Not now
              </button>
              <button
                type="submit"
                className={moving.danger ? management.dangerButton : management.submitButton}
                disabled={busy || (moving.to === "rejected" && !reason.trim())}
                data-testid="confirm-move"
              >
                {busy ? "Working…" : moving.label}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
