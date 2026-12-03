"use client";

import { useState } from "react";
import {
  ListingStatus,
  ListingStatusChangeLog,
  ListingStatusInput,
} from "@/lib/listing-api";
import { FieldErrors } from "@/lib/use-managed-list";
import {
  formatDateTime,
  statusLabel,
  statusNeedsNote,
} from "./listing-utils";
import styles from "../../management.module.css";
import detail from "../../sellers/seller-detail.module.css";

const DECISIONS: { status: ListingStatus; label: string; className: string }[] = [
  { status: "approved", label: "Approve", className: `${detail.btn} ${detail.btnPrimary}` },
  { status: "changes_requested", label: "Request changes", className: detail.btn },
  { status: "rejected", label: "Reject", className: `${detail.btn} ${detail.btnDanger}` },
];

/** What the panel needs: a listing or a gig has the same moderation fields. */
export interface ModerationSubject {
  status: ListingStatus;
  note: string | null;
  status_change_logs: ListingStatusChangeLog[];
}

/** Listing Details section for moderation: approve, request changes or reject
 * (the last two need a note), see the current note, and read the full status
 * history, newest first. Mirrors the backend's PATCH `status` / `note` flow and
 * the append-only `status_change_logs` (docs/listing-complete-guide.md §8).
 * A note is only read when the status really changes, so a decision that
 * repeats the current status is disabled. */
export function ListingModerationPanel({
  listing,
  fieldErrors,
  formError,
  submitting,
  onSubmit,
  noun = "listing",
}: {
  listing: ModerationSubject;
  /** What it is called in the messages: "listing" or "gig". */
  noun?: string;
  fieldErrors: FieldErrors;
  formError: string | null;
  submitting: boolean;
  onSubmit: (input: ListingStatusInput) => void;
}) {
  const [note, setNote] = useState("");
  const [otherStatus, setOtherStatus] = useState<"" | "draft" | "pending">("");
  const [localError, setLocalError] = useState<string | null>(null);

  function decide(status: ListingStatus) {
    const trimmed = note.trim();
    if (statusNeedsNote(status) && !trimmed) {
      setLocalError(
        status === "rejected"
          ? `Write a note explaining why this ${noun} is rejected.`
          : "Write a note telling the owner what to change.",
      );
      return;
    }
    setLocalError(null);
    const input: ListingStatusInput = { status };
    if (trimmed) input.note = trimmed;
    onSubmit(input);
  }

  const shownError = localError ?? formError;
  // Logs come newest first; sort defensively so the order never depends on it.
  const logs = [...listing.status_change_logs].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );

  return (
    <div className={detail.card}>
      <div className={detail.cardHead}>
        <h2 className={detail.cardTitle}>Moderation</h2>
        <p className={detail.cardDesc}>
          Approve this {noun}, ask the owner for changes, or reject it.
        </p>
      </div>

      <div className={detail.summary} style={{ gridTemplateColumns: "minmax(0, 1fr) minmax(0, 2fr)" }}>
        <div className={detail.summaryItem}>
          <span className={detail.statLabel}>Current status</span>
          <span className={`${detail.badge} ${listingBadge(listing.status)}`}>
            {statusLabel(listing.status)}
          </span>
        </div>
        <div className={detail.summaryItem}>
          <span className={detail.statLabel}>Latest note</span>
          <span style={{ color: listing.note ? "#1f2a24" : "#9aa9a0" }}>
            {listing.note ?? "No note on the latest change."}
          </span>
        </div>
      </div>

      <div>
        <label className={detail.fieldLabel} htmlFor="moderation-note">
          Note
        </label>
        <textarea
          id="moderation-note"
          className={detail.textarea}
          style={{ marginTop: 0 }}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Required to reject or request changes. The owner sees it."
        />
        {(fieldErrors.note?.[0] || fieldErrors.status?.[0]) && (
          <p className={detail.fieldError}>{fieldErrors.note?.[0] ?? fieldErrors.status?.[0]}</p>
        )}
        <p className={detail.hint}>
          The note is saved with the status change. Choosing the status the {noun} already has
          changes nothing.
        </p>
      </div>
      {shownError && (
        <p className={detail.error} role="alert" style={{ marginTop: "1rem" }}>
          {shownError}
        </p>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.6rem", marginTop: "1.1rem" }}>
        {DECISIONS.map((decision) => (
          <button
            key={decision.status}
            type="button"
            className={decision.className}
            disabled={submitting || listing.status === decision.status}
            onClick={() => decide(decision.status)}
          >
            {decision.label}
          </button>
        ))}
        <span style={{ marginLeft: "auto", color: "#78897f" }}>or move back to</span>
        <select
          className={styles.filterSelect}
          aria-label={`Move this ${noun} back to`}
          value={otherStatus}
          disabled={submitting}
          onChange={(event) => {
            const next = event.target.value as "" | "draft" | "pending";
            setOtherStatus("");
            if (next && next !== listing.status) decide(next);
          }}
        >
          <option value="">Choose…</option>
          <option value="pending" disabled={listing.status === "pending"}>
            Pending
          </option>
          <option value="draft" disabled={listing.status === "draft"}>
            Draft
          </option>
        </select>
      </div>

      <div className={detail.section}>
        <h3 className={detail.sectionTitle}>Status history</h3>
        {logs.length === 0 ? (
          <p className={detail.empty}>No history yet.</p>
        ) : (
          <div className={detail.tableWrap}>
            <table className={detail.table}>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Status</th>
                  <th>Note</th>
                  <th>Changed by</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td style={{ whiteSpace: "nowrap" }}>{formatDateTime(log.created_at)}</td>
                    <td>
                      <span className={`${detail.badge} ${listingBadge(log.status)}`}>
                        {statusLabel(log.status)}
                      </span>
                    </td>
                    <td>{log.note ?? <span className={detail.muted}>—</span>}</td>
                    <td>
                      {log.creator_name} <span className={detail.muted}>({log.creator_type})</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function listingBadge(status: ListingStatus): string {
  switch (status) {
    case "approved":
      return detail.bGreen;
    case "pending":
      return detail.bAmber;
    case "rejected":
      return detail.bRed;
    case "changes_requested":
      return detail.bBlue;
    default:
      return detail.bGray;
  }
}
