"use client";

import { useState } from "react";
import {
  SellerDetail,
  SellerReviewInput,
  SellerStatus,
  SellerVerificationStatus,
} from "@/lib/accounts-api";
import { FieldErrors } from "@/lib/use-managed-list";
import {
  ACCESS_TIER_LABELS,
  ACCESS_TIER_TEXT,
  STATUS_LABELS,
  VERIFICATION_LABELS,
  accessTier,
  accountStatusBlock,
  detailStatusColor,
  detailTierColor,
  detailVerificationColor,
  formatDateTime,
  segmentColor,
  verificationBlock,
  wasEverVerified,
} from "./seller-badges";
import styles from "./seller-detail.module.css";

const VERIFICATIONS: SellerVerificationStatus[] = ["unverified", "pending", "verified", "rejected"];
const ACCOUNT_STATUSES: SellerStatus[] = ["active", "inactive", "suspended"];

const VERIFICATION_TONE: Record<SellerVerificationStatus, "green" | "amber" | "red" | "gray"> = {
  verified: "green",
  pending: "amber",
  rejected: "red",
  unverified: "gray",
};
const STATUS_TONE: Record<SellerStatus, "green" | "amber" | "red"> = {
  active: "green",
  inactive: "amber",
  suspended: "red",
};

/** What the account status becomes when the verification changes, or null when
 * it is left alone (backend rule 3). */
function sideEffect(
  target: SellerVerificationStatus,
  status: SellerStatus,
): { text: string; status?: SellerStatus } | null {
  if (target === "pending") {
    return status === "inactive" ? null : { text: "The account status becomes Inactive." };
  }
  if (target === "rejected") {
    return status === "suspended" ? null : { text: "The account status becomes Suspended." };
  }
  if (target === "unverified" && status === "active") {
    return { text: "An Unverified seller cannot be Active, so the account status becomes Inactive.", status: "inactive" };
  }
  return null;
}

/** Seller Details section where an admin sets the two statuses of a seller and
 * reads the change history (the oldest entry is the registration itself).
 * The buttons carry the status names exactly: the four Verification statuses
 * (Unverified, Pending, Verified, Rejected) and the three Account statuses
 * (Active, Inactive, Suspended). They are separate switches on purpose.
 * Rules from docs/admin/seller-verification-guide.md:
 *  - A Rejected seller can only move to Pending.
 *  - A seller who has ever been Verified can never be Rejected.
 *  - Pending makes the account Inactive, Rejected makes it Suspended, an
 *    Unverified seller cannot be Active; a Verified one is free.
 *  - Rejected needs a note. Any real change leaves the Seller Request queue.
 * The server enforces all of it; the screen switches off what it knows will be
 * refused and says why. */
export function VerificationPanel({
  seller,
  fieldErrors,
  formError,
  submitting,
  onSubmit,
}: {
  seller: SellerDetail;
  fieldErrors: FieldErrors;
  formError: string | null;
  submitting: boolean;
  onSubmit: (input: SellerReviewInput) => void;
}) {
  const [target, setTarget] = useState<SellerVerificationStatus | null>(null);
  const [note, setNote] = useState("");
  const [noteMissing, setNoteMissing] = useState(false);
  const [alsoActive, setAlsoActive] = useState(true);

  const everVerified = wasEverVerified(seller);
  const tier = accessTier(seller);

  function openVerification(next: SellerVerificationStatus) {
    setTarget(next);
    setNote("");
    setNoteMissing(false);
    setAlsoActive(seller.status !== "active");
  }

  function confirmVerification(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!target) return;
    const text = note.trim();
    if (target === "rejected" && !text) {
      setNoteMissing(true);
      return;
    }
    const input: SellerReviewInput = { verification_status: target };
    if (text) input.verification_note = text;
    if (target === "verified" && alsoActive && seller.status !== "active") input.status = "active";
    const effect = sideEffect(target, seller.status);
    if (effect?.status) input.status = effect.status;
    onSubmit(input);
  }

  function setAccountStatus(next: SellerStatus) {
    const verified = seller.verification_status === "verified";
    const lockedText = verified
      ? "They can still log in and see their account, but are fully locked: they cannot change anything, not even their profile."
      : "They can still log in and change their profile, but cannot use seller features.";
    const words: Record<SellerStatus, string> = {
      active: `Set "${seller.name}" to Active? They can use the full seller features.`,
      inactive: `Set "${seller.name}" to Inactive? ${lockedText} Set Active again to restore access.`,
      suspended: `Set "${seller.name}" to Suspended? ${lockedText} Set Active again to restore access.`,
    };
    if (!window.confirm(words[next])) return;
    onSubmit({ status: next });
  }

  const verificationReasons = new Set<string>();
  const statusReasons = new Set<string>();
  const effect = target ? sideEffect(target, seller.status) : null;

  return (
    <div className={styles.card}>
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle}>Review &amp; access</h2>
        <p className={styles.cardDesc}>
          Decide whether this seller is verified and whether their account can operate.
        </p>
      </div>

      {seller.is_seller_request && (
        <p className={styles.banner}>
          <span>
            {seller.verification_status === "pending"
              ? `This seller was rejected, fixed their application and resubmitted it on ${new Date(
                  seller.requested_at ?? seller.created_at,
                ).toLocaleDateString()}.`
              : `This seller signed up on ${new Date(
                  seller.requested_at ?? seller.created_at,
                ).toLocaleDateString()} and is waiting for a decision.`}{" "}
            Check the documents below, then set the verification to Verified or Rejected. Until the
            seller is Verified and Active, they can log in but can only change their own profile.
          </span>
        </p>
      )}

      <div className={styles.summary}>
        <div className={styles.summaryItem}>
          <span className={styles.statLabel}>Verification</span>
          <span
            className={`${styles.badge} ${detailVerificationColor(seller.verification_status)}`}
            data-testid="current-verification"
          >
            {VERIFICATION_LABELS[seller.verification_status]}
          </span>
        </div>
        <div className={styles.summaryItem}>
          <span className={styles.statLabel}>Account status</span>
          <span className={`${styles.badge} ${detailStatusColor(seller.status)}`} data-testid="current-status">
            {STATUS_LABELS[seller.status]}
          </span>
        </div>
        <div className={styles.summaryItem}>
          <span className={styles.statLabel}>Access</span>
          <span className={`${styles.badge} ${detailTierColor(tier)}`} data-testid="current-tier">
            {ACCESS_TIER_LABELS[tier]}
          </span>
        </div>
        <p className={styles.summaryNote} data-testid="tier-text">
          Every account status can log in. {ACCESS_TIER_TEXT[tier]}
        </p>
        {seller.verification_note && (
          <p className={styles.summaryNote}>
            <strong>Latest note:</strong> {seller.verification_note}
          </p>
        )}
      </div>

      {formError && (
        <p className={styles.error} role="alert" data-testid="review-error">
          {formError}
        </p>
      )}

      <div className={styles.field}>
        <span className={styles.fieldLabel} id="verification-label">
          Set verification status
        </span>
        <div
          className={styles.segmented}
          role="group"
          aria-labelledby="verification-label"
          data-testid="verification-buttons"
        >
          {VERIFICATIONS.map((value) => {
            const current = seller.verification_status === value;
            const reason = verificationBlock(seller.verification_status, value, everVerified);
            if (reason) verificationReasons.add(reason);
            return (
              <button
                key={value}
                type="button"
                className={`${styles.segment} ${segmentColor(VERIFICATION_TONE[value])}`}
                aria-pressed={current || target === value}
                data-testid={`verify-${value}`}
                disabled={submitting || current || reason !== null || target === value}
                title={current ? "This is the current verification status." : (reason ?? undefined)}
                onClick={() => openVerification(value)}
              >
                {VERIFICATION_LABELS[value]}
              </button>
            );
          })}
        </div>
        {seller.verification_status === "rejected" && (
          <p className={styles.hint} data-testid="rejected-login-hint">
            A Rejected seller is Suspended but can still log in and change their profile and
            documents, then press Resubmit. Resubmit sets the verification to Pending and the
            account to Inactive, and puts them back in the Seller Request queue.
          </p>
        )}
        {[...verificationReasons].map((reason) => (
          <p key={reason} className={styles.hint} data-testid="verification-reason">
            {reason}
          </p>
        ))}
      </div>

      {target && (
        <form
          className={`${styles.decision} ${target === "rejected" ? styles.decisionDanger : ""}`}
          onSubmit={confirmVerification}
          data-testid="verification-form"
        >
          <p className={styles.decisionTitle}>Set verification to {VERIFICATION_LABELS[target]}</p>
          {effect && (
            <p className={styles.hint} data-testid="verification-effect">
              {effect.text}
            </p>
          )}
          {target === "verified" && seller.status !== "active" && (
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={alsoActive}
                onChange={(event) => setAlsoActive(event.target.checked)}
                data-testid="also-active"
              />
              <span>Also set the account status to Active, so the seller can use the full seller features</span>
            </label>
          )}
          <label className={`${styles.fieldLabel}`} htmlFor="verification_note" style={{ marginTop: "0.9rem", marginBottom: 0 }}>
            {target === "rejected"
              ? "Note (required) — the seller sees it, and it is kept in the history"
              : "Note (optional)"}
          </label>
          <textarea
            id="verification_note"
            className={styles.textarea}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={target === "rejected" ? "For example: the NID photo is unreadable." : undefined}
            autoFocus
          />
          {noteMissing && <p className={styles.fieldError}>A note is required when rejecting.</p>}
          {fieldErrors.verification_note?.[0] && (
            <p className={styles.fieldError}>{fieldErrors.verification_note[0]}</p>
          )}
          <div className={styles.actions}>
            <button type="button" className={styles.btn} disabled={submitting} onClick={() => setTarget(null)}>
              Cancel
            </button>
            <button
              type="submit"
              className={`${styles.btn} ${target === "rejected" ? styles.btnDanger : styles.btnPrimary}`}
              disabled={submitting}
              data-testid="verification-confirm"
            >
              {submitting ? "Saving…" : `Set ${VERIFICATION_LABELS[target]}`}
            </button>
          </div>
        </form>
      )}

      <div className={styles.field}>
        <span className={styles.fieldLabel} id="status-label">
          Set account status
        </span>
        <div
          className={styles.segmented}
          role="group"
          aria-labelledby="status-label"
          data-testid="status-buttons"
        >
          {ACCOUNT_STATUSES.map((value) => {
            const current = seller.status === value;
            const reason = accountStatusBlock(seller.verification_status, value);
            if (reason && !current) statusReasons.add(reason);
            return (
              <button
                key={value}
                type="button"
                className={`${styles.segment} ${segmentColor(STATUS_TONE[value])}`}
                aria-pressed={current}
                data-testid={`status-${value}`}
                disabled={submitting || current || reason !== null}
                title={current ? "This is the current account status." : (reason ?? undefined)}
                onClick={() => setAccountStatus(value)}
              >
                {STATUS_LABELS[value]}
              </button>
            );
          })}
        </div>
        {[...statusReasons].map((reason) => (
          <p key={reason} className={styles.hint} data-testid="status-reason">
            {reason}
          </p>
        ))}
      </div>

      <details className={styles.rules} data-testid="rules-note">
        <summary>Status rules</summary>
        <p>
          Rejected can only move to Pending. A seller who has ever been Verified can never be
          Rejected. Pending makes the account Inactive, Rejected makes it Suspended, and an
          Unverified seller cannot be Active. Any change of verification or account status takes the
          seller out of the Seller Request queue.
        </p>
      </details>

      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>Status history</h3>
        {seller.verification_logs.length === 0 ? (
          <p className={styles.empty}>No history yet.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Status</th>
                  <th>Note</th>
                  <th>Changed by</th>
                </tr>
              </thead>
              <tbody>
                {seller.verification_logs.map((log, index) => (
                  <tr key={log.id}>
                    <td style={{ whiteSpace: "nowrap" }}>{formatDateTime(log.created_at)}</td>
                    <td>
                      <span className={`${styles.badge} ${detailVerificationColor(log.verification_status)}`}>
                        {VERIFICATION_LABELS[log.verification_status]}
                      </span>
                    </td>
                    <td>{log.verification_note ?? <span className={styles.muted}>—</span>}</td>
                    <td>
                      {log.creator_name}{" "}
                      <span className={styles.muted}>
                        ({log.creator_type}
                        {log.creator_type === "seller"
                          ? index === seller.verification_logs.length - 1
                            ? " — sign-up"
                            : " — resubmitted"
                          : ""}
                        )
                      </span>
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
