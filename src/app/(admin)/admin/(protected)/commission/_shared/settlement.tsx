"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CommissionEvent,
  CommissionPayment,
  Withdrawal,
  getCommissionEvent,
  getCommissionPayment,
  getWithdrawal,
  listCommissionPayments,
  listWithdrawals,
} from "@/lib/admin-commission-api";
import type { CursorResponse } from "@/lib/accounts-api";
import { ApiError } from "@/lib/api";
import { AuthError, clearSession } from "@/lib/auth";
import { useCursorList } from "@/lib/use-cursor-list";
import { Item } from "../../_shared/detail-parts";
import detail from "../../sellers/seller-detail.module.css";
import styles from "../../management.module.css";

export type Kind = "withdrawal" | "payment";

type Row = Withdrawal | CommissionPayment;

const COPY = {
  withdrawal: {
    title: "Withdrawals",
    subtitle: "Every time the platform has handed money over to a seller.",
    empty: "No withdrawals yet.",
    one: "Withdrawal",
    icon: "💸",
    base: "/admin/commission/withdrawals",
    back: "All withdrawals",
    amountLabel: "Paid to seller",
    direction: "Platform → seller",
    eventsHint: "Gateway earnings included in this withdrawal.",
    column: "Net to seller",
  },
  payment: {
    title: "Commission Payments",
    subtitle: "Every time a seller has handed commission over to the platform.",
    empty: "No commission payments yet.",
    one: "Commission payment",
    icon: "🧾",
    base: "/admin/commission/commission-payments",
    back: "All commission payments",
    amountLabel: "Paid to platform",
    direction: "Seller → platform",
    eventsHint: "COD commission settled by this payment.",
    column: "Commission",
  },
} as const;

function money(v: string | null | undefined) {
  return Number(v ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function initial(name: string) {
  return name.trim().charAt(0).toUpperCase() || "S";
}

/** The list of Withdrawals or Commission Payments (same shape). */
export function SettlementListClient({ kind }: { kind: Kind }) {
  const router = useRouter();
  const copy = COPY[kind];
  const fetcher = (kind === "withdrawal" ? listWithdrawals : listCommissionPayments) as (
    t: URLSearchParams | string,
  ) => Promise<CursorResponse<Row>>;
  const { items, loading, loadingMore, error, hasMore, loadMore } = useCursorList<Row>(fetcher, "", {});
  const total = items.reduce((sum, row) => sum + Number(row.amount), 0);

  return (
    <div>
      <div className={styles.pageHeading}>
        <div>
          <h1 className={styles.title}>{copy.title}</h1>
          <p className={styles.subtitle}>{copy.subtitle}</p>
        </div>
      </div>

      {error && <p className={styles.errorBanner}>{error}</p>}

      {loading ? (
        <p className={styles.stateRow}>Loading…</p>
      ) : items.length === 0 ? (
        <p className={styles.stateRow}>{copy.empty}</p>
      ) : (
        <>
          <div className={detail.stats} style={{ gridTemplateColumns: "repeat(auto-fit, minmax(14rem, 1fr))" }}>
            <div className={detail.stat}>
              <p className={detail.statLabel}>Shown</p>
              <p className={detail.statValue}>{items.length}{hasMore ? "+" : ""}</p>
            </div>
            <div className={detail.stat}>
              <p className={detail.statLabel}>Total amount shown</p>
              <p className={detail.statValue}>{money(String(total))}</p>
            </div>
          </div>

          <div className={detail.tableWrap} style={{ background: "#fff", borderRadius: 16 }}>
            <table className={detail.table}>
              <thead>
                <tr>
                  <th>Seller</th>
                  <th style={{ textAlign: "right" }}>Amount</th>
                  <th>Orders</th>
                  <th>Notes</th>
                  <th>Recorded by</th>
                  <th>When</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.id} onClick={() => router.push(`${copy.base}/${row.id}`)} style={{ cursor: "pointer" }}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.7rem" }}>
                        <span className={detail.avatar} style={{ width: 34, height: 34, fontSize: "0.8rem", boxShadow: "none" }}>
                          {initial(row.seller_name)}
                        </span>
                        <Link
                          href={`/admin/commission/sellers/${row.seller}`}
                          onClick={(e) => e.stopPropagation()}
                          style={{ fontWeight: 600, color: "#0f1f18" }}
                        >
                          {row.seller_name}
                        </Link>
                      </div>
                    </td>
                    <td style={{ textAlign: "right", fontWeight: 700, fontVariantNumeric: "tabular-nums", color: "#0d7a4b" }}>
                      {money(row.amount)}
                    </td>
                    <td>
                      <span className={`${detail.badge} ${detail.bGray}`}>{row.commission_event_ids.length}</span>
                    </td>
                    <td style={{ maxWidth: "16rem" }}>
                      {row.notes ? (
                        <span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{row.notes}</span>
                      ) : (
                        <span className={detail.muted}>—</span>
                      )}
                    </td>
                    <td>{row.creator_name ?? <span className={detail.muted}>—</span>}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{new Date(row.created_at).toLocaleString()}</td>
                    <td style={{ textAlign: "right" }}>
                      <button type="button" className={detail.btn}>
                        View →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {hasMore && (
        <div style={{ display: "flex", justifyContent: "center", marginTop: "1.25rem" }}>
          <button type="button" className={detail.btn} disabled={loadingMore} onClick={loadMore}>
            {loadingMore ? "Loading…" : "Load more"}
          </button>
        </div>
      )}
    </div>
  );
}

/** One Withdrawal or Commission Payment, with the orders it covers. */
export function SettlementDetailClient({ kind, id }: { kind: Kind; id: number }) {
  const router = useRouter();
  const copy = COPY[kind];
  const [row, setRow] = useState<Row | null>(null);
  const [events, setEvents] = useState<CommissionEvent[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setLoadError(null);
    (kind === "withdrawal" ? getWithdrawal(id) : getCommissionPayment(id))
      .then((data) => {
        if (cancelled) return;
        setRow(data);
        // The row only carries event ids: load each one, for the order list.
        Promise.all(data.commission_event_ids.slice(0, 100).map((eventId) => getCommissionEvent(eventId).catch(() => null)))
          .then((all) => {
            if (!cancelled) setEvents(all.filter((e): e is CommissionEvent => e !== null));
          })
          .catch(() => {
            if (!cancelled) setEvents([]);
          });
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
            ? `This ${copy.one.toLowerCase()} does not exist.`
            : `Couldn't load this ${copy.one.toLowerCase()}. Please try again.`,
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, id]);

  if (loading) return <p className={styles.stateRow}>Loading…</p>;
  if (loadError || !row) {
    return (
      <div>
        <button type="button" className={styles.backLink} onClick={() => router.push(copy.base)}>
          ← {copy.back}
        </button>
        <p className={styles.errorBanner}>{loadError ?? "Not found."}</p>
      </div>
    );
  }

  const count = row.commission_event_ids.length;
  const eventTotal =
    events?.reduce((sum, e) => sum + Number(kind === "withdrawal" ? (e.seller_net_amount ?? 0) : e.commission_amount), 0) ?? null;

  return (
    <div className={detail.page}>
      <button type="button" className={detail.back} onClick={() => router.push(copy.base)}>
        ← {copy.back}
      </button>

      <header className={detail.header}>
        <span className={detail.avatar} style={{ borderRadius: 16 }}>
          {copy.icon}
        </span>
        <div className={detail.headerMain}>
          <h1 className={detail.name}>
            {copy.one} #{row.id}
          </h1>
          <div className={detail.contact}>
            <span>
              {row.seller_name} · {new Date(row.created_at).toLocaleString()}
            </span>
          </div>
          <div className={detail.badges}>
            <span className={`${detail.badge} ${detail.bGreen}`}>Recorded</span>
            <span className={`${detail.badge} ${detail.bGray}`}>{copy.direction}</span>
          </div>
        </div>
        <div className={detail.headerActions}>
          <Link href={`/admin/commission/sellers/${row.seller}`} className={detail.btn}>
            Open seller wallet
          </Link>
        </div>
      </header>

      <div className={detail.stats}>
        <div className={detail.stat}>
          <p className={detail.statLabel}>{copy.amountLabel}</p>
          <p className={detail.statValue} style={{ color: "#0d7a4b" }}>
            {money(row.amount)}
          </p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Orders covered</p>
          <p className={detail.statValue}>{count}</p>
        </div>
        <div className={detail.stat}>
          <p className={detail.statLabel}>Recorded by</p>
          <p className={detail.statValue} style={{ fontSize: "1rem" }}>
            {row.creator_name ?? "—"}
          </p>
        </div>
      </div>

      <section className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Details</h2>
          <p className={detail.cardDesc}>What was recorded.</p>
        </div>
        <dl className={detail.grid}>
          <Item label="Seller">{row.seller_name}</Item>
          <Item label="Amount">{money(row.amount)}</Item>
          <Item label="Recorded">{new Date(row.created_at).toLocaleString()}</Item>
          <Item label="Notes" wide>
            {row.notes ? <span style={{ whiteSpace: "pre-line", fontWeight: 400 }}>{row.notes}</span> : ""}
          </Item>
          {row.attachment_url && (
            <Item label="Attachment" wide>
              <a href={row.attachment_url} target="_blank" rel="noreferrer" className={detail.docLink}>
                Open attachment ↗
              </a>
            </Item>
          )}
        </dl>
      </section>

      <section className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Orders covered ({count})</h2>
          <p className={detail.cardDesc}>{copy.eventsHint}</p>
        </div>
        {events == null ? (
          <p className={detail.empty}>Loading…</p>
        ) : events.length === 0 ? (
          <p className={detail.empty}>No order details available.</p>
        ) : (
          <>
            <div className={detail.tableWrap}>
              <table className={detail.table}>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Catalog</th>
                    <th>Payment</th>
                    <th style={{ textAlign: "right" }}>Order total</th>
                    <th style={{ textAlign: "right" }}>{copy.column}</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((e) => (
                    <tr key={e.id}>
                      <td style={{ fontWeight: 600 }}>
                        {e.order != null ? (
                          <Link href={`/admin/orders/${e.order}`} className={detail.docLink}>
                            #{e.order_number ?? e.order}
                          </Link>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td style={{ textTransform: "capitalize" }}>{e.catalog_type}</td>
                      <td style={{ textTransform: "uppercase" }}>{e.payment_type}</td>
                      <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{money(e.order_payable)}</td>
                      <td style={{ textAlign: "right", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                        {money(kind === "withdrawal" ? e.seller_net_amount : e.commission_amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {eventTotal != null && (
              <div className={detail.totals}>
                <div className={`${detail.totalRow} ${detail.totalRowStrong}`} style={{ marginTop: 0, paddingTop: 0, borderTop: "none" }}>
                  <span>Total</span>
                  <span>{money(String(eventTotal))}</span>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
