"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SellerDetail, SellerReviewInput, getSeller, updateSellerReview } from "@/lib/accounts-api";
import { AuthError, clearSession } from "@/lib/auth";
import { resolveMediaUrl } from "@/lib/env";
import { notifySellerRequestsChanged } from "@/lib/seller-request-count";
import { FieldErrors, parseFieldErrors } from "@/lib/use-managed-list";
import { formatMoney } from "../../_shared/readonly-field";
import {
  STATUS_LABELS,
  VERIFICATION_LABELS,
  detailStatusColor,
  detailVerificationColor,
  initials,
} from "../seller-badges";
import { ProfileChangeHistory } from "../profile-change-history";
import { SellerDocuments } from "../seller-documents";
import { SellerProfileView } from "../seller-profile-view";
import { VerificationPanel } from "../verification-panel";
import styles from "../seller-detail.module.css";
import base from "../../management.module.css";

/** What the admin is told after each decision. */
function describeDecision(input: SellerReviewInput, name: string): string {
  if (input.verification_status) {
    const extra = input.status ? ` and the account status to ${STATUS_LABELS[input.status]}` : "";
    return `${name}: verification set to ${VERIFICATION_LABELS[input.verification_status]}${extra}.`;
  }
  if (input.status) return `${name}: account status set to ${STATUS_LABELS[input.status]}.`;
  return "Saved.";
}

/** `from` is "requests" when the admin came from the Seller Request queue, so
 * "Back" returns there. */
export function SellerDetailClient({ id, from }: { id: number; from?: string }) {
  const router = useRouter();
  const [seller, setSeller] = useState<SellerDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [verificationSubmitting, setVerificationSubmitting] = useState(false);
  const [verificationFieldErrors, setVerificationFieldErrors] = useState<FieldErrors>({});
  const [verificationFormError, setVerificationFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const backToRequests = from === "requests";
  const backHref = backToRequests ? "/admin/sellers/requests" : "/admin/sellers";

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
    setLoading(true);
    setLoadError(null);

    getSeller(id)
      .then((detail) => {
        if (!cancelled) setSeller(detail);
      })
      .catch((err) => {
        if (cancelled) return;
        if (!handleAuthError(err)) {
          setLoadError("Couldn't load this seller. Please try again.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleDecision(input: SellerReviewInput) {
    setVerificationSubmitting(true);
    setVerificationFieldErrors({});
    setVerificationFormError(null);
    setNotice(null);
    try {
      const updated = await updateSellerReview(id, input);
      setSeller(updated);
      setNotice(describeDecision(input, updated.name));
      // The seller has left the queue: the menu badge counts again.
      notifySellerRequestsChanged();
    } catch (err) {
      if (!handleAuthError(err)) {
        const { fieldErrors, message } = parseFieldErrors(err);
        setVerificationFieldErrors(fieldErrors);
        setVerificationFormError(
          message ?? Object.values(fieldErrors).flat().filter(Boolean).join(" "),
        );
      }
    } finally {
      setVerificationSubmitting(false);
    }
  }

  if (loading) {
    return <p className={base.stateRow}>Loading…</p>;
  }

  if (loadError || !seller) {
    return <p className={base.errorBanner}>{loadError ?? "Seller not found."}</p>;
  }

  return (
    <div className={styles.page}>
      <button type="button" className={styles.back} onClick={() => router.push(backHref)}>
        ← {backToRequests ? "Back to Seller Requests" : "Back to Sellers"}
      </button>

      <header className={styles.header}>
        <span className={styles.avatar}>
          {seller.profile_pic_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={resolveMediaUrl(seller.profile_pic_url) ?? undefined} alt="" />
          ) : (
            initials(seller.name)
          )}
        </span>
        <div className={styles.headerMain}>
          <h1 className={styles.name}>{seller.name}</h1>
          <div className={styles.contact}>
            <span>{seller.email}</span>
            <span>{seller.phone}</span>
          </div>
          <div className={styles.badges}>
            <span className={`${styles.badge} ${detailVerificationColor(seller.verification_status)}`}>
              {VERIFICATION_LABELS[seller.verification_status]}
            </span>
            <span className={`${styles.badge} ${detailStatusColor(seller.status)}`}>
              {STATUS_LABELS[seller.status]}
            </span>
            {seller.is_seller_request && (
              <span className={`${styles.badge} ${styles.bAmber}`}>Seller request</span>
            )}
          </div>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnPrimary}`}
            onClick={() => router.push(`/admin/sellers/${id}/edit`)}
          >
            Edit seller
          </button>
        </div>
      </header>

      <div className={styles.stats}>
        <div className={styles.stat}>
          <p className={styles.statLabel}>Wallet balance</p>
          <p className={styles.statValue}>{formatMoney(seller.wallet_balance)}</p>
        </div>
        <div className={styles.stat}>
          <p className={styles.statLabel}>Bonus balance</p>
          <p className={styles.statValue}>{formatMoney(seller.bonus_balance)}</p>
        </div>
        <div className={styles.stat}>
          <p className={styles.statLabel}>Signed up</p>
          <p className={styles.statValue}>{new Date(seller.created_at).toLocaleDateString()}</p>
        </div>
      </div>

      {notice && (
        <p className={styles.notice} role="status">
          {notice}
          {backToRequests && (
            <>
              {" "}
              <button type="button" className={styles.linkBtn} onClick={() => router.push(backHref)}>
                Back to the queue
              </button>
            </>
          )}
        </p>
      )}

      {/* Keyed by the decision state, so the panel's own form fields start
          fresh after every verification or account status change. */}
      <VerificationPanel
        key={`${seller.verification_status}|${seller.status}|${seller.verification_logs.length}`}
        seller={seller}
        fieldErrors={verificationFieldErrors}
        formError={verificationFormError}
        submitting={verificationSubmitting}
        onSubmit={handleDecision}
      />

      <SellerDocuments seller={seller} />

      <SellerProfileView seller={seller} />

      <ProfileChangeHistory logs={seller.profile_change_logs ?? []} />
    </div>
  );
}
