"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BidListItem, listBids } from "@/lib/admin-bids-api";
import { JobDetail, JobStatus, getJob, updateJob } from "@/lib/admin-jobs-api";
import { AuthError, clearSession } from "@/lib/auth";
import { describeLoadError } from "@/lib/load-error";
import { FieldErrors, parseFieldErrors } from "@/lib/use-managed-list";
import { Modal } from "@/components/modal";
import { useResolvedLocation } from "../../_shared/use-resolved-location";
import { formatDateTime } from "../../catalog/listings/listing-utils";
import {
  JOB_MOVES,
  JOB_STATUS_OPTIONS,
  bidStatusLabel,
  bidTone,
  jobIsEditable,
  jobStatusLabel,
  jobTone,
  moveBlockedReason,
  tierText,
} from "../job-utils";
import styles from "../../management.module.css";
import detail from "../../sellers/seller-detail.module.css";

const MOVE_LABELS: Record<JobStatus, string> = {
  open_for_bidding: "Reopen for bidding",
  draft: "Pause (draft)",
  pending: "Move to pending",
  in_progress: "In progress",
  completed: "Mark complete",
  cancelled: "Cancel job",
};

function Item({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  const empty = children === "" || children == null;
  return (
    <div className={`${detail.item} ${wide ? detail.gridWide : ""}`}>
      <dt>{label}</dt>
      <dd>{empty ? <span className={detail.muted}>—</span> : children}</dd>
    </div>
  );
}

export function JobDetailClient({ id }: { id: number }) {
  const router = useRouter();
  const [job, setJob] = useState<JobDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [bids, setBids] = useState<BidListItem[] | null>(null);
  const [moving, setMoving] = useState(false);
  const [moveError, setMoveError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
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
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoadError(null);
    getJob(id)
      .then((detail) => {
        if (!cancelled) setJob(detail);
      })
      .catch((err) => {
        if (cancelled || handleAuthError(err)) return;
        setLoadError(
          describeLoadError(
            err,
            "This job was not found. It may be a product or a gig (those are under Listing).",
            "Couldn't load this job. Please try again.",
          ),
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    listBids(new URLSearchParams({ listing: String(id), limit: "50" }))
      .then((res) => {
        if (!cancelled) setBids(res.results);
      })
      .catch(() => {
        if (!cancelled) setBids([]);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, reload]);

  const location = useResolvedLocation({
    country: job?.location.country ?? null,
    state: job?.location.state ?? null,
    city: job?.location.city ?? null,
    thana: job?.location.thana ?? null,
  });

  async function move(to: JobStatus, note?: string) {
    setMoving(true);
    setMoveError(null);
    setReasonError(null);
    try {
      const body: Parameters<typeof updateJob>[1] = { status: to };
      if (note) body.note = note;
      await updateJob(id, body);
      setCancelling(false);
      setReason("");
      setReload((n) => n + 1);
    } catch (err) {
      if (handleAuthError(err)) return;
      const { fieldErrors, message }: { fieldErrors: FieldErrors; message: string | null } =
        parseFieldErrors(err);
      const text =
        fieldErrors.note?.[0] ?? fieldErrors.status?.[0] ?? fieldErrors.detail?.[0] ?? message ?? "Couldn't change the status.";
      if (cancelling) setReasonError(text);
      else setMoveError(text);
    } finally {
      setMoving(false);
    }
  }

  function startMove(to: JobStatus) {
    if (!job) return;
    if (to === "cancelled") {
      setReason("");
      setReasonError(null);
      setCancelling(true);
    } else if (window.confirm(`${MOVE_LABELS[to]}?`)) {
      void move(to);
    }
  }

  function submitCancel(event: React.FormEvent) {
    event.preventDefault();
    if (!job) return;
    const text = reason.trim();
    // A hired job needs a reason; any other cancel may leave it out.
    if (job.status === "in_progress" && text === "") {
      setReasonError("A reason is required to cancel a hired job.");
      return;
    }
    void move("cancelled", text || undefined);
  }

  if (loading) return <p className={styles.stateRow}>Loading…</p>;
  if (loadError || !job) {
    return (
      <div>
        <button type="button" className={styles.backLink} onClick={() => router.push("/admin/jobs")}>
          ← Back to Jobs
        </button>
        <p className={styles.errorBanner}>{loadError ?? "Job not found."}</p>
      </div>
    );
  }

  const allowed = JOB_MOVES[job.status];
  const hiredBid = bids?.find((b) => b.status === "accepted" || b.status === "completed");
  const accepted = typeof job.accepted_bid === "object" ? job.accepted_bid : null;
  const acceptedId = accepted?.id ?? (typeof job.accepted_bid === "number" ? job.accepted_bid : hiredBid?.id);

  const editable = jobIsEditable(job.status);

  return (
    <div className={detail.page}>
      <button type="button" className={detail.back} onClick={() => router.push("/admin/jobs")}>
        ← Back to Jobs
      </button>

      <header className={detail.header}>
        <span className={detail.avatar} style={{ borderRadius: 16 }}>
          💼
        </span>
        <div className={detail.headerMain}>
          <h1 className={detail.name}>{job.title}</h1>
          {job.title_bn && <div className={detail.contact}>{job.title_bn}</div>}
          <div className={detail.badges}>
            <span className={`${detail.badge} ${jobTone(job.status)}`}>{jobStatusLabel(job.status)}</span>
            {job.urgent ? <span className={`${detail.badge} ${detail.bAmber}`}>Urgent</span> : null}
            <span className={`${detail.badge} ${detail.bGray}`}>Posted by buyer</span>
          </div>
        </div>
        <div className={detail.headerActions}>
          <button
            type="button"
            className={`${detail.btn} ${detail.btnPrimary}`}
            disabled={!editable}
            title={
              editable
                ? undefined
                : "A hired, completed or cancelled job cannot be edited. Use the status actions."
            }
            onClick={() => router.push(`/admin/jobs/${id}/edit`)}
          >
            Edit job
          </button>
        </div>
      </header>

      <div className={detail.stats}>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Budget from</p>
          <p className={detail.statValue}>
            {job.budget ? tierText(job.budget.price, job.budget.price_type) : "—"}
          </p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Bids received</p>
          <p className={detail.statValue}>{job.bid_count}</p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Delivery</p>
          <p className={detail.statValue}>{job.delivery_days != null ? `${job.delivery_days} days` : "—"}</p>
        </div>
      </div>

      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Status</h2>
          <p className={detail.cardDesc}>
            Only moves that are valid from {jobStatusLabel(job.status)} can be pressed. A job is hired
            by accepting one of its bids; a hired job can then be completed or, by an admin, cancelled
            with a reason.
          </p>
        </div>
        {moveError && <p className={detail.error}>{moveError}</p>}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem" }}>
          {JOB_STATUS_OPTIONS.filter((opt) => opt.value !== job.status && opt.value !== "in_progress").map(
            (opt) => {
              const ok = allowed.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  className={`${detail.btn} ${opt.value === "cancelled" ? detail.btnOutlineDanger : ""}`}
                  disabled={!ok || moving}
                  title={ok ? undefined : moveBlockedReason(job.status, opt.value)}
                  onClick={() => startMove(opt.value)}
                >
                  {MOVE_LABELS[opt.value]}
                </button>
              );
            },
          )}
        </div>
        {job.note && (
          <p className={detail.summaryNote} style={{ marginTop: "1rem" }}>
            <strong>Last note:</strong> {job.note}
          </p>
        )}
      </div>

      {acceptedId != null && (
        <div className={detail.card}>
          <div className={detail.cardHead}>
            <h2 className={detail.cardTitle}>Hired bid</h2>
            <p className={detail.cardDesc}>The bid that got this job.</p>
          </div>
          <Link href={`/admin/bidding/${acceptedId}`} className={detail.docLink}>
            Bid #{acceptedId}
            {hiredBid ? ` · ${hiredBid.bidder.name}` : accepted?.bidder ? ` · ${accepted.bidder.name}` : ""} →
          </Link>
        </div>
      )}

      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Overview</h2>
          <p className={detail.cardDesc}>Who posted it and what they need.</p>
        </div>
        <dl className={detail.grid}>
          <Item label="Buyer">
            {job.buyer.name}
            <span className={`${detail.verifiedTick} ${detail.muted}`}>
              {[job.buyer.phone, job.buyer.email].filter(Boolean).join(" · ")}
            </span>
          </Item>
          <Item label="Category">{job.category.name}</Item>
          <Item label="Location">{location}</Item>
        </dl>

        <div className={detail.section}>
          <h3 className={detail.sectionTitle}>Content</h3>
          <dl className={detail.grid}>
            <Item label="Description" wide>
              <span style={{ whiteSpace: "pre-line", fontWeight: 400 }}>{job.description}</span>
            </Item>
            {job.description_bn && (
              <Item label="Description (Bangla)" wide>
                <span style={{ whiteSpace: "pre-line", fontWeight: 400 }}>{job.description_bn}</span>
              </Item>
            )}
            {job.package_includes && (
              <Item label="What the job includes" wide>
                <span style={{ whiteSpace: "pre-line", fontWeight: 400 }}>{job.package_includes}</span>
              </Item>
            )}
          </dl>
        </div>

        <div className={detail.section}>
          <h3 className={detail.sectionTitle}>Schedule</h3>
          <dl className={detail.grid}>
            <Item label="Needed from">{job.available_from ? formatDateTime(job.available_from) : ""}</Item>
            <Item label="Needed until">{job.available_to ? formatDateTime(job.available_to) : ""}</Item>
            <Item label="Delivery days">{job.delivery_days != null ? String(job.delivery_days) : ""}</Item>
            <Item label="Posted">{formatDateTime(job.created_at)}</Item>
            <Item label="Last changed">{formatDateTime(job.updated_at)}</Item>
          </dl>
        </div>
      </div>

      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Budget</h2>
          <p className={detail.cardDesc}>What the buyer is willing to pay.</p>
        </div>
        <div className={detail.tableWrap}>
          <table className={detail.table}>
            <thead>
              <tr>
                <th>Price type</th>
                <th>Price</th>
                <th>Note</th>
                <th>State</th>
              </tr>
            </thead>
            <tbody>
              {job.skus.map((sku) => (
                <tr key={sku.id}>
                  <td style={{ textTransform: "capitalize" }}>{sku.price_type}</td>
                  <td style={{ fontWeight: 600 }}>{tierText(sku.price, sku.price_type)}</td>
                  <td>{sku.description ?? <span className={detail.muted}>—</span>}</td>
                  <td>
                    <span className={`${detail.badge} ${sku.is_active ? detail.bGreen : detail.bGray}`}>
                      {sku.is_active ? "Active" : "Hidden"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className={detail.card}>
        <div className={detail.cardHead} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1rem" }}>
          <div>
            <h2 className={detail.cardTitle}>Bids ({job.bid_count})</h2>
            <p className={detail.cardDesc}>Offers sellers made on this job.</p>
          </div>
          <Link href={`/admin/bidding?listing=${id}`} className={detail.docLink}>
            Open in Bidding →
          </Link>
        </div>
        {bids == null ? (
          <p className={detail.empty}>Loading…</p>
        ) : bids.length === 0 ? (
          <p className={detail.empty}>No bids on this job yet.</p>
        ) : (
          <div className={detail.tableWrap}>
            <table className={detail.table}>
              <thead>
                <tr>
                  <th>Seller</th>
                  <th>Status</th>
                  <th>Quote</th>
                  <th>Placed</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {bids.map((bid) => (
                  <tr key={bid.id}>
                    <td style={{ fontWeight: 600 }}>{bid.bidder.name}</td>
                    <td>
                      <span className={`${detail.badge} ${bidTone(bid.status)}`}>{bidStatusLabel(bid.status)}</span>
                    </td>
                    <td>{bid.price_tiers.map((t) => tierText(t.total_price, t.price_type)).join(" · ")}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{formatDateTime(bid.created_at)}</td>
                    <td style={{ textAlign: "right" }}>
                      <button type="button" className={detail.btn} onClick={() => router.push(`/admin/bidding/${bid.id}`)}>
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {bids != null && job.bid_count > bids.length && (
          <p className={detail.hint}>
            Showing the latest {bids.length} of {job.bid_count} bids.{" "}
            <Link href={`/admin/bidding?listing=${id}`} className={detail.docLink}>
              See all of them in Bidding
            </Link>
            .
          </p>
        )}
        {job.status === "open_for_bidding" && (
          <div style={{ marginTop: "1rem" }}>
            <button
              type="button"
              className={detail.btn}
              onClick={() => router.push(`/admin/bidding/new?listing=${id}`)}
            >
              + Add a bid for a seller
            </button>
          </div>
        )}
      </div>

      {cancelling && (
        <Modal title="Cancel this job" onClose={() => !moving && setCancelling(false)}>
          <form onSubmit={submitCancel}>
            <p className={styles.fieldHint}>
              Every live bid on this job is cancelled
              {job.status === "in_progress" ? ", and the hired bid's order is cancelled too" : ""}. This
              cannot be undone.
              {job.status === "in_progress" ? " A reason is required." : ""}
            </p>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="job-cancel-reason">
                Reason{job.status === "in_progress" ? " (required)" : " (optional)"}
              </label>
              <textarea
                id="job-cancel-reason"
                className={styles.textarea}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
              {reasonError && <p className={styles.fieldError}>{reasonError}</p>}
            </div>
            <div className={styles.formActions}>
              <button type="button" className={styles.cancelButton} onClick={() => setCancelling(false)} disabled={moving}>
                Keep job
              </button>
              <button type="submit" className={styles.dangerButton} disabled={moving}>
                {moving ? "Cancelling…" : "Cancel job"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
