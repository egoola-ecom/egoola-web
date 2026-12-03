"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AcceptedOrder,
  BidDetail,
  BidTier,
  acceptBid,
  acceptedTierId,
  getBid,
  rejectBid,
  updateBid,
} from "@/lib/admin-bids-api";
import { AuthError, clearSession } from "@/lib/auth";
import { describeLoadError } from "@/lib/load-error";
import { parseFieldErrors } from "@/lib/use-managed-list";
import { Modal } from "@/components/modal";
import { formatAmount, formatDateTime } from "../../catalog/listings/listing-utils";
import {
  bidStatusLabel,
  bidTone,
  jobStatusLabel,
  jobTone,
  tierText,
} from "../../jobs/job-utils";
import styles from "../../management.module.css";
import detail from "../../sellers/seller-detail.module.css";

function Item({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  const empty = children === "" || children == null;
  return (
    <div className={`${detail.item} ${wide ? detail.gridWide : ""}`}>
      <dt>{label}</dt>
      <dd>{empty ? <span className={detail.muted}>—</span> : children}</dd>
    </div>
  );
}

type Dialog = "accept" | "reject" | "cancel" | null;

function errorText(err: unknown): string {
  const { fieldErrors, message } = parseFieldErrors(err);
  return (
    fieldErrors.price_tier_id?.[0] ??
    fieldErrors.note?.[0] ??
    fieldErrors.status?.[0] ??
    fieldErrors.detail?.[0] ??
    fieldErrors["0"]?.[0] ??
    Object.values(fieldErrors)[0]?.[0] ??
    message ??
    "Something went wrong."
  );
}

export function BidDetailClient({ id }: { id: number }) {
  const router = useRouter();
  const [bid, setBid] = useState<BidDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [pickedTier, setPickedTier] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [order, setOrder] = useState<AcceptedOrder | null>(null);
  const [reload, setReload] = useState(0);

  function handleAuthError(err: unknown): boolean {
    if (err instanceof AuthError) {
      clearSession("admin");
      router.replace("/admin/login");
      return true;
    }
    return false;
  }

  useEffect(() => {
    let cancelled = false;
    getBid(id)
      .then((detail) => {
        if (!cancelled) setBid(detail);
      })
      .catch((err) => {
        if (cancelled || handleAuthError(err)) return;
        setLoadError(describeLoadError(err, "This bid was not found.", "Couldn't load this bid. Please try again."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, reload]);

  function open(kind: Exclude<Dialog, null>) {
    setDialogError(null);
    setReason("");
    setPickedTier(null);
    setDialog(kind);
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setDialogError(null);
    try {
      await action();
      setDialog(null);
      setReload((n) => n + 1);
    } catch (err) {
      if (!handleAuthError(err)) setDialogError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  function submitAccept(event: React.FormEvent) {
    event.preventDefault();
    if (!bid) return;
    const multi = bid.price_tiers.length > 1;
    if (multi && pickedTier == null) {
      setDialogError("Pick the price option you are accepting.");
      return;
    }
    void run(async () => {
      const res = await acceptBid(id, multi ? (pickedTier as number) : undefined);
      setOrder(res.order);
    });
  }

  function submitReject(event: React.FormEvent) {
    event.preventDefault();
    if (reason.trim() === "") {
      setDialogError("A reason is required.");
      return;
    }
    void run(async () => {
      await rejectBid(id, reason.trim());
      setOrder(null);
    });
  }

  function submitCancel(event: React.FormEvent) {
    event.preventDefault();
    void run(async () => {
      await updateBid(id, { status: "cancelled" });
    });
  }

  if (loading) return <p className={styles.stateRow}>Loading…</p>;
  if (loadError || !bid) {
    return (
      <div>
        <button type="button" className={styles.backLink} onClick={() => router.push("/admin/bidding")}>
          ← Back to Bidding
        </button>
        <p className={styles.errorBanner}>{loadError ?? "Bid not found."}</p>
      </div>
    );
  }

  const hiredTierId = acceptedTierId(bid);
  const pending = bid.status === "pending";
  const accepted = bid.status === "accepted";
  const tierRow = (tier: BidTier) => (
    <tr key={tier.id}>
      <td style={{ textTransform: "capitalize" }}>{tier.price_type}</td>
      <td>{tierText(tier.price, tier.price_type)}</td>
      <td>{tier.duration}</td>
      <td style={{ fontWeight: 700 }}>{formatAmount(tier.total_price)}</td>
      <td>{tier.description ?? <span className={detail.muted}>—</span>}</td>
      <td>{hiredTierId === tier.id ? <span className={`${detail.badge} ${detail.bGreen}`}>Hired</span> : null}</td>
    </tr>
  );
  const quote =
    bid.price_tiers.length === 1
      ? formatAmount(bid.price_tiers[0].total_price)
      : `${bid.price_tiers.length} options`;
  const initial = bid.bidder.name.trim().charAt(0).toUpperCase() || "S";

  return (
    <div className={detail.page}>
      <button type="button" className={detail.back} onClick={() => router.push("/admin/bidding")}>
        ← Back to Bidding
      </button>

      <header className={detail.header}>
        <span className={detail.avatar}>{initial}</span>
        <div className={detail.headerMain}>
          <h1 className={detail.name}>Bid #{bid.id}</h1>
          <div className={detail.contact}>
            <span>
              {bid.bidder.name} on{" "}
              <Link href={`/admin/jobs/${bid.job.id}`} className={detail.docLink}>
                {bid.job.title}
              </Link>
            </span>
          </div>
          <div className={detail.badges}>
            <span className={`${detail.badge} ${bidTone(bid.status)}`}>{bidStatusLabel(bid.status)}</span>
            <span className={`${detail.badge} ${jobTone(bid.job.status)}`}>
              Job: {jobStatusLabel(bid.job.status)}
            </span>
          </div>
        </div>
        <div className={detail.headerActions}>
          {pending && (
            <>
              <button type="button" className={`${detail.btn} ${detail.btnPrimary}`} onClick={() => open("accept")}>
                Accept bid
              </button>
              <button type="button" className={detail.btn} onClick={() => router.push(`/admin/bidding/${id}/edit`)}>
                Edit
              </button>
              <button type="button" className={`${detail.btn} ${detail.btnOutlineDanger}`} onClick={() => open("cancel")}>
                Cancel bid
              </button>
            </>
          )}
          {accepted && (
            <button type="button" className={`${detail.btn} ${detail.btnOutlineDanger}`} onClick={() => open("reject")}>
              Reject (undo hire)
            </button>
          )}
        </div>
      </header>

      {order && (
        <p className={detail.notice} role="status">
          Bid accepted. Order #{order.id} was created ({order.status.replace("_", " ")}), payable{" "}
          {formatAmount(order.payable)}. There is no order screen yet, so this is the only place it is
          shown.
        </p>
      )}

      <div className={detail.stats}>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Quote</p>
          <p className={detail.statValue}>{quote}</p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Proposed start</p>
          <p className={detail.statValue}>{bid.proposed_start ? new Date(bid.proposed_start).toLocaleDateString() : "—"}</p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Placed</p>
          <p className={detail.statValue}>{new Date(bid.created_at).toLocaleDateString()}</p>
        </div>
      </div>

      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Bid details</h2>
          <p className={detail.cardDesc}>
            <Link href={`/admin/jobs/${bid.job.id}`} className={detail.docLink}>Open the job</Link>
            {" · "}
            <Link href={`/admin/bidding?listing=${bid.job.id}`} className={detail.docLink}>All bids on this job</Link>
            {" · "}
            <Link href={`/admin/sellers/${bid.bidder.id}`} className={detail.docLink}>Open the seller</Link>
          </p>
        </div>
        <dl className={detail.grid}>
          <Item label="Seller">
            {bid.bidder.name}
            <span className={`${detail.verifiedTick} ${detail.muted}`}>{bid.bidder.phone}</span>
          </Item>
          <Item label="Job">
            {bid.job.title} <span className={detail.muted}>#{bid.job.id}</span>
          </Item>
          <Item label="Message" wide>
            {bid.description ? <span style={{ whiteSpace: "pre-line", fontWeight: 400 }}>{bid.description}</span> : ""}
          </Item>
          {bid.note && (
            <Item label="Note" wide>
              {bid.note}
            </Item>
          )}
        </dl>

        <div className={detail.section}>
          <h3 className={detail.sectionTitle}>Schedule</h3>
          <dl className={detail.grid}>
            <Item label="Proposed start">{bid.proposed_start ? formatDateTime(bid.proposed_start) : ""}</Item>
            <Item label="Proposed end">{bid.proposed_end ? formatDateTime(bid.proposed_end) : ""}</Item>
            <Item label="Actual start">{bid.actual_start_date ? formatDateTime(bid.actual_start_date) : ""}</Item>
            <Item label="Actual end">{bid.actual_end_date ? formatDateTime(bid.actual_end_date) : ""}</Item>
            <Item label="Placed">{formatDateTime(bid.created_at)}</Item>
            <Item label="Last changed">{formatDateTime(bid.updated_at)}</Item>
          </dl>
        </div>
      </div>

      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Price options</h2>
          <p className={detail.cardDesc}>What the seller quoted. The buyer picks one when hiring.</p>
        </div>
        <div className={detail.tableWrap}>
          <table className={detail.table}>
            <thead>
              <tr>
                <th>Type</th>
                <th>Price</th>
                <th>Duration</th>
                <th>Total</th>
                <th>Note</th>
                <th></th>
              </tr>
            </thead>
            <tbody>{bid.price_tiers.map(tierRow)}</tbody>
          </table>
        </div>
      </div>

      {dialog === "accept" && (
        <Modal title="Accept this bid" onClose={() => !busy && setDialog(null)}>
          <form onSubmit={submitAccept}>
            <p className={styles.fieldHint}>
              Hires {bid.bidder.name} on the buyer&apos;s behalf. The job moves to in progress, every
              other pending bid is rejected and an order is created.
            </p>
            {bid.price_tiers.length > 1 ? (
              <div className={styles.field}>
                <span className={styles.label}>Which price option is the buyer accepting?</span>
                {bid.price_tiers.map((tier) => (
                  <label key={tier.id} className={styles.checkboxField}>
                    <input
                      type="radio"
                      name="tier"
                      checked={pickedTier === tier.id}
                      onChange={() => setPickedTier(tier.id)}
                    />
                    {tierText(tier.price, tier.price_type)} × {tier.duration} = {formatAmount(tier.total_price)}
                  </label>
                ))}
              </div>
            ) : (
              <p>
                Price: <strong>{formatAmount(bid.price_tiers[0]?.total_price ?? "0")}</strong>
              </p>
            )}
            {dialogError && <p className={styles.fieldError}>{dialogError}</p>}
            <div className={styles.formActions}>
              <button type="button" className={styles.cancelButton} onClick={() => setDialog(null)} disabled={busy}>
                Close
              </button>
              <button type="submit" className={styles.submitButton} disabled={busy}>
                {busy ? "Accepting…" : "Accept bid"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {dialog === "reject" && (
        <Modal title="Undo this hire" onClose={() => !busy && setDialog(null)}>
          <form onSubmit={submitReject}>
            <p className={styles.fieldHint}>
              The bid becomes rejected, its order is cancelled and the job opens for bids again. Bids
              that lost earlier stay rejected.
            </p>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="bid-reject-reason">
                Reason (required)
              </label>
              <textarea
                id="bid-reject-reason"
                className={styles.textarea}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
              {dialogError && <p className={styles.fieldError}>{dialogError}</p>}
            </div>
            <div className={styles.formActions}>
              <button type="button" className={styles.cancelButton} onClick={() => setDialog(null)} disabled={busy}>
                Close
              </button>
              <button type="submit" className={styles.dangerButton} disabled={busy}>
                {busy ? "Rejecting…" : "Reject bid"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {dialog === "cancel" && (
        <Modal title="Cancel this bid" onClose={() => !busy && setDialog(null)}>
          <form onSubmit={submitCancel}>
            <p className={styles.fieldHint}>
              The bid is withdrawn on the seller&apos;s behalf. The seller can place a new bid later.
            </p>
            {dialogError && <p className={styles.fieldError}>{dialogError}</p>}
            <div className={styles.formActions}>
              <button type="button" className={styles.cancelButton} onClick={() => setDialog(null)} disabled={busy}>
                Keep bid
              </button>
              <button type="submit" className={styles.dangerButton} disabled={busy}>
                {busy ? "Cancelling…" : "Cancel bid"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
