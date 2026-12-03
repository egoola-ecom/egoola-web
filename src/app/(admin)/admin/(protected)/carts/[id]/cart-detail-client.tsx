"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CartDetail, CartLine, getCart } from "@/lib/admin-carts-api";
import { AuthError, clearSession } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { ListingThumb, actorLabel, formatDateTime } from "../../_shared/buyer-cell";
import { formatMoney } from "../../_shared/readonly-field";
import styles from "../../management.module.css";
import detail from "../../sellers/seller-detail.module.css";
import { Item } from "../../_shared/detail-parts";

/** Colour and size when there are any, else the SKU code. */
function variantOf(line: CartLine): string {
  const parts = [line.color, line.size].filter(Boolean);
  if (parts.length > 0) return parts.join(" / ");
  return line.listing_sku.sku ?? "—";
}

export function CartDetailClient({ id }: { id: number }) {
  const router = useRouter();
  const [cart, setCart] = useState<CartDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setLoadError(null);
    getCart(id)
      .then((detail) => {
        if (!cancelled) setCart(detail);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof AuthError) {
          clearSession("admin");
          router.replace("/admin/login");
          return;
        }
        setLoadError(
          err instanceof ApiError && err.status === 404
            ? "This cart does not exist."
            : "Couldn't load this cart. Please try again.",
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

  if (loading) return <p className={styles.stateRow}>Loading…</p>;
  if (loadError || !cart) {
    return <p className={styles.errorBanner}>{loadError ?? "Cart not found."}</p>;
  }

  const isService = cart.cart_type === "service";
  const unavailable = cart.items.filter((line) => !line.available).length;

  return (
    <div className={detail.page}>
      <button type="button" className={detail.back} onClick={() => router.push("/admin/carts")}>
        ← Back to Carts
      </button>

      <header className={detail.header}>
        <span className={detail.avatar} style={{ borderRadius: 16 }}>
          🛒
        </span>
        <div className={detail.headerMain}>
          <h1 className={detail.name}>Cart #{cart.id}</h1>
          <div className={detail.contact}>
            <span>
              {cart.buyer.name} · {cart.buyer.phone}
            </span>
          </div>
          <div className={detail.badges}>
            <span className={`${detail.badge} ${detail.bBlue}`} style={{ textTransform: "capitalize" }}>
              {cart.cart_type}
            </span>
            <span className={`${detail.badge} ${cart.is_active ? detail.bGreen : detail.bGray}`}>
              {cart.is_active ? "Open" : "Closed"}
            </span>
            {unavailable > 0 && (
              <span className={`${detail.badge} ${detail.bAmber}`}>{unavailable} unavailable</span>
            )}
          </div>
        </div>
        {cart.order != null && (
          <div className={detail.headerActions}>
            <button type="button" className={`${detail.btn} ${detail.btnPrimary}`} onClick={() => router.push(`/admin/orders/${cart.order}`)}>
              View order #{cart.order}
            </button>
          </div>
        )}
      </header>

      <div className={detail.stats}>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Subtotal</p>
          <p className={detail.statValue}>{formatMoney(cart.subtotal)}</p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Items</p>
          <p className={detail.statValue}>{cart.item_count}</p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Last changed</p>
          <p className={detail.statValue}>{new Date(cart.updated_at).toLocaleDateString()}</p>
        </div>
      </div>

      <section className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Buyer</h2>
          <p className={detail.cardDesc}>Whose cart this is.</p>
        </div>
        <div className={detail.person}>
          <div className={detail.personName}>
            <Link href={`/admin/buyers/${cart.buyer.id}`}>{cart.buyer.name}</Link>
          </div>
          <div className={detail.personMeta}>
            {cart.buyer.phone} · Wallet {formatMoney(cart.buyer.wallet_balance)} · Account {cart.buyer.status}
          </div>
          <div style={{ display: "flex", gap: "1.1rem", flexWrap: "wrap" }}>
            <Link href={`/admin/carts?buyer=${cart.buyer.id}`} className={detail.personLink}>
              All carts of this buyer →
            </Link>
            <Link href={`/admin/wishlists?buyer=${cart.buyer.id}`} className={detail.personLink}>
              Wishlist of this buyer →
            </Link>
          </div>
        </div>
      </section>

      <section className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Items ({cart.item_count})</h2>
          <p className={detail.cardDesc}>What is in the cart right now.</p>
        </div>
        <div className={detail.tableWrap}>
          <table className={detail.table}>
            <thead>
              <tr>
                <th>Listing</th>
                <th>Variant</th>
                <th>{isService ? "Duration" : "Qty"}</th>
                <th>Unit price</th>
                <th style={{ textAlign: "right" }}>Line subtotal</th>
              </tr>
            </thead>
            <tbody>
              {cart.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className={detail.empty}>
                    This cart has no items.
                  </td>
                </tr>
              ) : (
                cart.items.map((line) => (
                  <tr key={line.id}>
                    <td>
                      <div className={styles.thumbCell}>
                        <ListingThumb url={line.listing.image_url} />
                        <div>
                          <div style={{ fontWeight: 600 }}>{line.listing.title}</div>
                          <div className={detail.muted} style={{ textTransform: "capitalize" }}>
                            {line.listing.catalog_type} · #{line.listing.id}
                          </div>
                          {!line.available && (
                            <span
                              className={`${detail.badge} ${detail.bAmber}`}
                              title="The SKU is inactive, the listing is no longer approved, or stock can no longer cover the quantity."
                            >
                              Unavailable
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>
                      {variantOf(line)}
                      {!line.listing_sku.is_active && <div className={detail.muted}>SKU inactive</div>}
                    </td>
                    <td>{(isService ? line.duration : line.qty) ?? "—"}</td>
                    <td>
                      {formatMoney(line.unit_price)}
                      {line.listing_sku.discounted_price !== line.listing_sku.price && (
                        <div className={styles.strikePrice}>{formatMoney(line.listing_sku.price)}</div>
                      )}
                    </td>
                    <td style={{ textAlign: "right", fontWeight: 600 }}>{formatMoney(line.line_subtotal)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className={detail.totals}>
          <div className={`${detail.totalRow} ${detail.totalRowStrong}`} style={{ marginTop: 0, paddingTop: 0, borderTop: "none" }}>
            <span>Subtotal</span>
            <span>{formatMoney(cart.subtotal)}</span>
          </div>
        </div>
      </section>

      <section className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Record</h2>
        </div>
        <dl className={detail.grid}>
          <Item label="Created">{formatDateTime(cart.created_at)}</Item>
          <Item label="Created by">{actorLabel(cart.creator_name, cart.creator_type)}</Item>
          <Item label="Last changed">{formatDateTime(cart.updated_at)}</Item>
          <Item label="Changed by">{actorLabel(cart.updater_name, cart.updater_type)}</Item>
        </dl>
      </section>
    </div>
  );
}
