"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ALL_ORDER_STATUSES,
  ORDER_STATUS_LABEL,
  OrderStatusBadge,
  PAYMENT_STATUS_LABEL,
  PaymentStatusBadge,
  itemAmountText,
  itemRateUnit,
} from "@/components/order-status";
import { Modal } from "@/components/modal";
import { AdminOrder, getOrder, revertOrderToDue, setOrderPaid, updateOrderStatus } from "@/lib/admin-orders-api";
import { ApiError } from "@/lib/api";
import { AuthError, clearSession } from "@/lib/auth";
import { placeText } from "@/lib/buyer/buyer-addresses-api";
import { canMarkPaid, type SellerOrderStatus } from "@/lib/seller-order-api";
import { parseFieldErrors } from "@/lib/use-managed-list";
import { actorLabel, formatDateTime } from "../../_shared/buyer-cell";
import { formatMoney } from "../../_shared/readonly-field";
import styles from "../../management.module.css";
import detail from "../../sellers/seller-detail.module.css";
import { Item, Timeline } from "../../_shared/detail-parts";

function errorText(err: unknown): string {
  if (err instanceof ApiError && err.status === 403) return "You are not allowed to change this order.";
  if (err instanceof ApiError && err.status === 404) return "This order does not exist.";
  const { fieldErrors, message } = parseFieldErrors(err);
  return (
    fieldErrors.status?.[0] ??
    fieldErrors.reason?.[0] ??
    fieldErrors.detail?.[0] ??
    Object.values(fieldErrors)[0]?.[0] ??
    message ??
    "Something went wrong. Please try again."
  );
}

export function OrderDetailClient({ id }: { id: number }) {
  const router = useRouter();
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [target, setTarget] = useState<SellerOrderStatus>("pending");
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [paymentAction, setPaymentAction] = useState<"paid" | "due" | null>(null);
  const [revertNotes, setRevertNotes] = useState("");
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  function authFailed(err: unknown): boolean {
    if (!(err instanceof AuthError)) return false;
    clearSession("admin");
    router.replace("/admin/login");
    return true;
  }

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setLoadError(null);
    getOrder(id)
      .then((detail) => {
        if (cancelled) return;
        setOrder(detail);
        setTarget(detail.status);
      })
      .catch((err) => {
        if (cancelled || authFailed(err)) return;
        setLoadError(
          err instanceof ApiError && err.status === 404
            ? "This order does not exist."
            : err instanceof ApiError && err.status === 403
              ? "You are not allowed to see this."
              : "Couldn't load this order. Please try again.",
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

  async function apply() {
    if (!order || busy) return;
    setBusy(true);
    setSaveError(null);
    try {
      const from = order.status;
      // The answer is the whole order: replace it, never merge.
      const next = await updateOrderStatus(id, target, target === "rejected" || target === "cancelled" ? reason : undefined);
      setOrder(next);
      setTarget(next.status);
      setReason("");
      setConfirming(false);
      setSaved(`Order #${id} moved from ${ORDER_STATUS_LABEL[from] ?? from} to ${ORDER_STATUS_LABEL[next.status] ?? next.status}.`);
    } catch (err) {
      if (authFailed(err)) return;
      setSaveError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function applyPaymentAction() {
    if (!order || !paymentAction || paymentBusy) return;
    setPaymentBusy(true);
    setPaymentError(null);
    try {
      const next = paymentAction === "paid" ? await setOrderPaid(id) : await revertOrderToDue(id, revertNotes.trim());
      setOrder(next);
      setPaymentAction(null);
      setRevertNotes("");
    } catch (err) {
      if (authFailed(err)) return;
      setPaymentError(errorText(err));
    } finally {
      setPaymentBusy(false);
    }
  }

  if (loading) return <p className={styles.stateRow}>Loading…</p>;
  if (loadError || !order) {
    return (
      <div>
        <button type="button" className={styles.backLink} onClick={() => router.push(order?.order_type === "service" ? "/admin/orders/gigs" : "/admin/orders")}>
          ← Back to Orders
        </button>
        <p className={styles.errorBanner} data-testid="order-load-error">
          {loadError ?? "Order not found."}
        </p>
      </div>
    );
  }

  const a = order.address;
  const askReason = target === "rejected" || target === "cancelled";
  const reasonShown = [
    order.rejected_reason ? `Rejected reason: ${order.rejected_reason}` : null,
    order.cancelled_reason ? `Cancelled reason: ${order.cancelled_reason}` : null,
  ].filter(Boolean);
  const backTo = order.order_type === "service" ? "/admin/orders/gigs" : "/admin/orders";
  const typeLabel = order.order_type === "service" ? "Gig" : order.order_type === "product" ? "Product" : order.order_type;

  return (
    <div className={detail.page}>
      <button type="button" className={detail.back} onClick={() => router.push(backTo)}>
        ← Back to Orders
      </button>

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
      </header>

      <div className={detail.stats}>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Payable</p>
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

      {saved && (
        <p className={detail.notice} role="status" data-testid="order-saved">
          {saved}
        </p>
      )}
      {reasonShown.length > 0 && (
        <div className={detail.banner} data-testid="order-reason">
          <span>
            {reasonShown.map((line) => (
              <div key={line}>{line}</div>
            ))}
          </span>
        </div>
      )}

      <section className={detail.card} data-testid="order-override">
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Change status</h2>
          <p className={detail.cardDesc}>
            An admin can move an order to any status from any status, forwards or backwards. Use it to
            fix a mistake or settle a dispute. Every move is kept in the history.
          </p>
        </div>
        <div className={detail.inlineRow}>
          <div style={{ minWidth: "14rem" }}>
            <label className={detail.fieldLabel} htmlFor="order-target">
              New status
            </label>
            <select
              id="order-target"
              className={styles.select}
              value={target}
              onChange={(event) => setTarget(event.target.value as SellerOrderStatus)}
            >
              {ALL_ORDER_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {ORDER_STATUS_LABEL[value]}
                </option>
              ))}
            </select>
          </div>
          {askReason && (
            <div style={{ flex: 1, minWidth: "16rem" }}>
              <label className={detail.fieldLabel} htmlFor="order-reason-input">
                Reason (optional, but please give one)
              </label>
              <textarea
                id="order-reason-input"
                className={styles.textarea}
                rows={2}
                maxLength={500}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </div>
          )}
          <button
            type="button"
            className={`${detail.btn} ${detail.btnPrimary}`}
            data-testid="apply-status"
            disabled={target === order.status || busy}
            onClick={() => {
              setSaveError(null);
              setSaved(null);
              setConfirming(true);
            }}
          >
            Apply status
          </button>
        </div>
      </section>

      <section className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>People</h2>
          <p className={detail.cardDesc}>Who bought and who sells.</p>
        </div>
        <div className={detail.pair}>
          <div className={detail.person} data-testid="order-buyer">
            <div className={detail.personRole}>Buyer</div>
            {order.buyer ? (
              <>
                <div className={detail.personName}>
                  <Link href={`/admin/buyers/${order.buyer.id}`}>{order.buyer.name}</Link>
                </div>
                <div className={detail.personMeta}>
                  {[order.buyer.phone, order.buyer.email].filter(Boolean).join(" · ") || "—"}
                </div>
                <div className={detail.personMeta}>
                  Wallet {formatMoney(order.buyer.wallet_balance)} · Account {order.buyer.status}
                </div>
                <Link href={`/admin/orders?buyer=${order.buyer.id}`} className={detail.personLink}>
                  All orders of this buyer →
                </Link>
              </>
            ) : (
              <div className={detail.personMeta}>—</div>
            )}
          </div>
          <div className={detail.person} data-testid="order-seller">
            <div className={detail.personRole}>Seller</div>
            {order.seller ? (
              <>
                <div className={detail.personName}>
                  <Link href={`/admin/sellers/${order.seller.id}`}>{order.seller.name}</Link>
                </div>
                <div className={detail.personMeta}>{order.seller.phone ?? "—"}</div>
                <Link href={`/admin/orders?seller=${order.seller.id}`} className={detail.personLink}>
                  All orders of this seller →
                </Link>
              </>
            ) : (
              <div className={detail.personName}>Sold by Egoola</div>
            )}
          </div>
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
                  <td>
                    <div style={{ fontWeight: 600 }}>{item.title_snapshot}</div>
                    <div className={detail.muted}>listing #{item.listing}</div>
                  </td>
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
            <span>Total (before discount)</span>
            <span>{formatMoney(order.total)}</span>
          </div>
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
            <span>Payable</span>
            <span>{formatMoney(order.payable)}</span>
          </div>
        </div>
      </section>

      {a && (
        <section className={detail.card} data-testid="order-address">
          <div className={detail.cardHead}>
            <h2 className={detail.cardTitle}>Delivery address</h2>
            <p className={detail.cardDesc}>Where the order goes.</p>
          </div>
          <dl className={detail.grid}>
            <Item label="Recipient">{a.name}</Item>
            <Item label="Phone">{a.phone}</Item>
            <Item label="Zip">{a.zip ?? ""}</Item>
            <Item label="Address" wide>
              {[a.address_line1, a.address_line2].filter(Boolean).join(", ")}
            </Item>
            <Item label="Area" wide>
              {placeText(a)}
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
            <div style={{ display: "flex", gap: "0.5rem" }}>
              {canMarkPaid(order) && (
                <button
                  type="button"
                  className={`${detail.btn} ${detail.btnPrimary}`}
                  data-testid="mark-paid"
                  onClick={() => {
                    setPaymentError(null);
                    setPaymentAction("paid");
                  }}
                >
                  Mark as paid
                </button>
              )}
              {order.payment_status === "paid" && (
                <button
                  type="button"
                  className={`${detail.btn} ${detail.btnOutlineDanger}`}
                  data-testid="revert-to-due"
                  onClick={() => {
                    setPaymentError(null);
                    setRevertNotes("");
                    setPaymentAction("due");
                  }}
                >
                  Revert to due
                </button>
              )}
            </div>
          </div>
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
                  rows={payment.status_histories}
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
        <Timeline rows={order.status_histories} labels={ORDER_STATUS_LABEL} testId="order-timeline" />
      </section>

      <section className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Record</h2>
        </div>
        <dl className={detail.grid} data-testid="order-audit">
          <Item label="Created">{formatDateTime(order.created_at)}</Item>
          <Item label="Created by">{actorLabel(order.creator_name, order.creator_type)}</Item>
          <Item label="Last changed">{formatDateTime(order.updated_at)}</Item>
          <Item label="Changed by">{actorLabel(order.updater_name, order.updater_type)}</Item>
          <Item label="Expected delivery">{order.expected_delivery_at ? formatDateTime(order.expected_delivery_at) : ""}</Item>
          <Item label="Completed">{order.completed_at ? formatDateTime(order.completed_at) : ""}</Item>
        </dl>
      </section>

      {confirming && (
        <Modal title="Change order status" onClose={() => !busy && setConfirming(false)}>
          <p className={styles.fieldHint} data-testid="confirm-text">
            Move order #{order.id} from <strong>{ORDER_STATUS_LABEL[order.status]}</strong> to{" "}
            <strong>{ORDER_STATUS_LABEL[target]}</strong>?
            {target === "delivered" && order.payment?.status === "due" ? " The payment will be marked paid." : ""}
          </p>
          {askReason && !reason.trim() && (
            <p className={styles.fieldHint}>No reason was given. That is allowed, but a reason helps whoever reads the history.</p>
          )}
          {askReason && reason.trim() && <p className={styles.fieldHint}>Reason: {reason.trim()}</p>}
          {saveError && (
            <p className={styles.fieldError} data-testid="save-error">
              {saveError}
            </p>
          )}
          <div className={styles.formActions}>
            <button type="button" className={styles.cancelButton} onClick={() => setConfirming(false)} disabled={busy}>
              Not now
            </button>
            <button type="button" className={styles.submitButton} onClick={() => void apply()} disabled={busy} data-testid="confirm-status">
              {busy ? "Working…" : "Change status"}
            </button>
          </div>
        </Modal>
      )}

      {paymentAction && (
        <Modal
          title={paymentAction === "paid" ? "Mark as paid" : "Revert to due"}
          onClose={() => !paymentBusy && setPaymentAction(null)}
        >
          {paymentAction === "paid" ? (
            <p className={styles.fieldHint}>
              Marks the order&apos;s current (or a fresh) payment as paid. Use this when money was collected outside
              the normal flow.
            </p>
          ) : (
            <>
              <p className={styles.fieldHint}>
                This order is currently marked paid. Reverting it back to due is a correction — use it when the
                payment never actually cleared.
              </p>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="revert-notes">
                  Note (required — why this is being reverted)
                </label>
                <textarea
                  id="revert-notes"
                  className={styles.textarea}
                  rows={3}
                  maxLength={500}
                  value={revertNotes}
                  onChange={(event) => setRevertNotes(event.target.value)}
                />
              </div>
            </>
          )}
          {paymentError && (
            <p className={styles.fieldError} data-testid="payment-action-error">
              {paymentError}
            </p>
          )}
          <div className={styles.formActions}>
            <button type="button" className={styles.cancelButton} onClick={() => setPaymentAction(null)} disabled={paymentBusy}>
              Not now
            </button>
            <button
              type="button"
              className={paymentAction === "due" ? styles.dangerButton : styles.submitButton}
              onClick={() => void applyPaymentAction()}
              disabled={paymentBusy || (paymentAction === "due" && !revertNotes.trim())}
              data-testid="confirm-payment-action"
            >
              {paymentBusy ? "Working…" : paymentAction === "paid" ? "Mark as paid" : "Revert to due"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
