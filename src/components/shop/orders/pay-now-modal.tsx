"use client";

import { useEffect, useState } from "react";
import { listPublicGateways, orderProblem, payOrder, type PublicGateway } from "@/lib/buyer/buyer-orders-api";
import { Modal } from "@/components/modal";

/** "Pay now" on an order whose payment is due/failed/cancelled: pick a
 * gateway (same list checkout itself offers, Cash on Delivery included —
 * the buyer may be switching off a failed off-site attempt) and submit.
 * A gateway that needs the buyer sent off-site hands back a `redirect_url`
 * (this navigates there immediately); Cash on Delivery doesn't — `onPaid`
 * runs instead, so the caller can refresh what it's showing. */
export function PayNowModal({ orderId, onClose, onPaid }: { orderId: number; onClose: () => void; onPaid: () => void }) {
  const [gateways, setGateways] = useState<PublicGateway[] | null>(null);
  const [gatewayId, setGatewayId] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listPublicGateways()
      .then((rows) => {
        if (cancelled) return;
        setGateways(rows);
        setGatewayId((current) => current ?? rows[0]?.id ?? null);
      })
      .catch(() => {
        if (!cancelled) setLoadError("Couldn't load payment methods. Please try again.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function submit() {
    if (gatewayId === null || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const { redirect_url } = await payOrder(orderId, gatewayId);
      if (redirect_url) {
        window.location.href = redirect_url;
        return;
      }
      onPaid();
    } catch (err) {
      setSubmitError(orderProblem(err).general ?? "Couldn't start the payment. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <Modal title="Pay now" onClose={onClose}>
      {loadError ? (
        <p className="text-danger small mb-0" role="alert">
          {loadError}
        </p>
      ) : !gateways ? (
        <p className="text-muted small mb-0">Loading…</p>
      ) : gateways.length === 0 ? (
        <p className="text-danger small mb-0" role="alert">
          No payment method is available right now. Please try again later.
        </p>
      ) : (
        <>
          {gateways.map((g) => (
            <label key={g.id} className="d-block mb-2">
              <input
                type="radio"
                name="pay-now-gateway"
                className="mr-2"
                checked={gatewayId === g.id}
                onChange={() => setGatewayId(g.id)}
              />
              {g.name}
              {g.description && <span className="text-muted small d-block ml-4">{g.description}</span>}
            </label>
          ))}
          {submitError && (
            <p className="text-danger small" role="alert">
              {submitError}
            </p>
          )}
          <div className="d-flex justify-content-end mt-3">
            <button type="button" className="btn btn-light border mr-2" disabled={submitting} onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-success"
              disabled={submitting || gatewayId === null}
              onClick={() => void submit()}
            >
              {submitting ? "Starting…" : "Pay now"}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
