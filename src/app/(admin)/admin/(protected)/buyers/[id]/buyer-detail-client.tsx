"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BuyerDetail, getBuyer, updateBuyer } from "@/lib/accounts-api";
import { apiErrorDetail } from "@/lib/api";
import { AuthError, clearSession } from "@/lib/auth";
import { resolveMediaUrl } from "@/lib/env";
import { formatMoney } from "../../_shared/readonly-field";
import { initials } from "../../_shared/profile-sections";
import styles from "../../sellers/seller-detail.module.css";
import { BuyerProfileView } from "../buyer-profile-view";
import base from "../../management.module.css";

export function BuyerDetailClient({ id }: { id: number }) {
  const router = useRouter();
  const [buyer, setBuyer] = useState<BuyerDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [togglingStatus, setTogglingStatus] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setLoadError(null);

    getBuyer(id)
      .then((detail) => {
        if (!cancelled) setBuyer(detail);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof AuthError) {
          clearSession("admin");
          router.replace("/admin/login");
          return;
        }
        setLoadError("Couldn't load this buyer. Please try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function toggleStatus() {
    if (!buyer) return;
    const nextStatus = buyer.status === "active" ? "suspended" : "active";
    setTogglingStatus(true);
    setActionError(null);
    try {
      const updated = await updateBuyer(buyer.id, { status: nextStatus });
      setBuyer(updated);
    } catch (err) {
      if (err instanceof AuthError) {
        clearSession("admin");
        router.replace("/admin/login");
        return;
      }
      setActionError(apiErrorDetail(err) ?? "Couldn't change this buyer's status.");
    } finally {
      setTogglingStatus(false);
    }
  }

  if (loading) return <p className={base.stateRow}>Loading…</p>;
  if (loadError || !buyer) {
    return <p className={base.errorBanner}>{loadError ?? "Buyer not found."}</p>;
  }

  const active = buyer.status === "active";

  return (
    <div className={styles.page}>
      <button type="button" className={styles.back} onClick={() => router.push("/admin/buyers")}>
        ← Back to Buyers
      </button>

      <header className={styles.header}>
        <span className={styles.avatar}>
          {buyer.profile_pic_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={resolveMediaUrl(buyer.profile_pic_url) ?? undefined} alt="" />
          ) : (
            initials(buyer.name)
          )}
        </span>
        <div className={styles.headerMain}>
          <h1 className={styles.name}>{buyer.name}</h1>
          <div className={styles.contact}>
            {buyer.email && <span>{buyer.email}</span>}
            {buyer.phone && <span>{buyer.phone}</span>}
          </div>
          <div className={styles.badges}>
            <span className={`${styles.badge} ${active ? styles.bGreen : styles.bRed}`}>
              {active ? "Active" : "Suspended"}
            </span>
          </div>
        </div>
        <div className={styles.headerActions}>
          <button type="button" className={styles.btn} onClick={() => router.push(`/admin/carts?buyer=${id}`)}>
            Carts
          </button>
          <button type="button" className={styles.btn} onClick={() => router.push(`/admin/wishlists?buyer=${id}`)}>
            Wishlist
          </button>
          <button
            type="button"
            className={`${styles.btn} ${active ? styles.btnOutlineDanger : ""}`}
            disabled={togglingStatus}
            onClick={() => void toggleStatus()}
          >
            {togglingStatus ? "Saving…" : active ? "Suspend" : "Activate"}
          </button>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnPrimary}`}
            onClick={() => router.push(`/admin/buyers/${id}/edit`)}
          >
            Edit buyer
          </button>
        </div>
      </header>

      <div className={styles.stats}>
        <div className={styles.stat}>
          <p className={styles.statLabel}>Wallet balance</p>
          <p className={styles.statValue}>{formatMoney(buyer.wallet_balance)}</p>
        </div>
        <div className={styles.stat}>
          <p className={styles.statLabel}>Email</p>
          <p className={styles.statValue}>{!buyer.email ? "Not set" : buyer.email_verified_at ? "Verified" : "Not verified"}</p>
        </div>
        <div className={styles.stat}>
          <p className={styles.statLabel}>Phone</p>
          <p className={styles.statValue}>{!buyer.phone ? "Not set" : buyer.phone_verified_at ? "Verified" : "Not verified"}</p>
        </div>
      </div>

      {actionError && <p className={styles.error}>{actionError}</p>}

      <BuyerProfileView buyer={buyer} />
    </div>
  );
}
