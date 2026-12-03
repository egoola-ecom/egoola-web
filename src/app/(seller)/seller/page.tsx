"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatMoney } from "@/app/(admin)/admin/(protected)/_shared/readonly-field";
import { formatDateTime } from "@/app/(admin)/admin/(protected)/catalog/listings/listing-utils";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/order-status";
import { MyWallet, getMyWallet } from "@/lib/seller-commission-api";
import { SellerOrderRow, listSellerOrders } from "@/lib/seller-order-api";
import shell from "../seller-shell.module.css";
import management from "@/app/(admin)/admin/(protected)/management.module.css";
import ox from "./orders/orders.module.css";
import { useSeller } from "./seller-context";

const TILES = [
  { href: "/seller/listings", icon: "🛍️", title: "Listings", text: "Add and manage your products." },
  { href: "/seller/gigs", icon: "🧰", title: "Gigs", text: "Offer freelance services for sale." },
  { href: "/seller/jobs", icon: "📋", title: "Job board", text: "Find jobs posted by buyers and bid on them." },
  { href: "/seller/bids", icon: "📨", title: "My bids", text: "Track the bids you've placed." },
  { href: "/seller/orders", icon: "📦", title: "Orders", text: "See and fulfil incoming orders." },
  { href: "/seller/profile", icon: "👤", title: "My profile", text: "Update your details and documents." },
];

const PAGE = 20;

export default function SellerDashboardPage() {
  const router = useRouter();
  const { me, handleAuthError } = useSeller();
  const [wallet, setWallet] = useState<MyWallet | null>(null);
  const [recent, setRecent] = useState<SellerOrderRow[] | null>(null);
  const [pending, setPending] = useState<{ n: number; more: boolean } | null>(null);

  // A seller who cannot operate (verified AND active) only has the profile.
  useEffect(() => {
    if (!me.can_operate) router.replace("/seller/profile");
  }, [me.can_operate, router]);

  // Each block loads on its own: one failure leaves the others on screen.
  useEffect(() => {
    if (!me.can_operate) return;
    let cancelled = false;
    const ignore = (err: unknown) => {
      handleAuthError(err);
    };
    getMyWallet()
      .then((w) => !cancelled && setWallet(w))
      .catch(ignore);
    listSellerOrders(new URLSearchParams({ limit: "5" }))
      .then((r) => !cancelled && setRecent(r.results))
      .catch(ignore);
    listSellerOrders(new URLSearchParams({ limit: String(PAGE), status: "pending" }))
      .then((r) => !cancelled && setPending({ n: r.results.length, more: Boolean(r.next) }))
      .catch(ignore);
    return () => {
      cancelled = true;
    };
  }, [me.can_operate, handleAuthError]);

  if (!me.can_operate) return <div className={shell.state}>Opening your profile…</div>;

  const money = (v: string) => formatMoney(v);

  return (
    <div>
      <section className={ox.hero}>
        <div>
          <div className={ox.heroTitle}>Welcome back, {me.name}</div>
          <p className={ox.heroText}>Your account is approved and active. Here is how your shop is doing today.</p>
        </div>
        <Link href="/seller/orders" className={ox.heroBtn}>
          View orders
        </Link>
      </section>

      <div className={ox.tiles}>
        <Link href="/seller/orders" className={`${ox.tile} ${pending && pending.n > 0 ? ox.tileWarn : ""}`}>
          <p className={ox.tileLabel}>Orders waiting for you</p>
          <p className={ox.tileValue}>{pending ? `${pending.n}${pending.more ? "+" : ""}` : "—"}</p>
          <p className={ox.tileHint}>Accept or reject them.</p>
        </Link>
        <Link href="/seller/wallet" className={ox.tile}>
          <p className={ox.tileLabel}>Total earning</p>
          <p className={ox.tileValue}>{wallet ? money(wallet.total_earning) : "—"}</p>
          <p className={ox.tileHint}>After platform commission.</p>
        </Link>
        <Link href="/seller/wallet" className={ox.tile}>
          <p className={ox.tileLabel}>Owed to you</p>
          <p className={ox.tileValue}>{wallet ? money(wallet.platform_due) : "—"}</p>
          <p className={ox.tileHint}>What the platform owes you.</p>
        </Link>
        <Link
          href="/seller/wallet"
          className={`${ox.tile} ${wallet && Number(wallet.due_to_platform) > 0 ? ox.tileWarn : ""}`}
        >
          <p className={ox.tileLabel}>Due to platform</p>
          <p className={ox.tileValue}>{wallet ? money(wallet.due_to_platform) : "—"}</p>
          <p className={ox.tileHint}>Commission on cash orders.</p>
        </Link>
      </div>

      <div className={`${ox.recent}`}>
        <div className={ox.sectionHead}>
          <h2 className={ox.sectionTitle}>Recent orders</h2>
          <Link href="/seller/orders" className={ox.sectionLink}>
            See all →
          </Link>
        </div>
        <div className={management.tableWrap}>
          <table className={management.table}>
            <thead>
              <tr>
                <th>Order</th>
                <th>Buyer</th>
                <th>Status</th>
                <th>Payment</th>
                <th>To collect</th>
              </tr>
            </thead>
            <tbody>
              {recent === null ? (
                <tr>
                  <td colSpan={5} className={management.stateRow}>
                    Loading…
                  </td>
                </tr>
              ) : recent.length === 0 ? (
                <tr>
                  <td colSpan={5} className={management.stateRow}>
                    No orders yet. They show up here as soon as a buyer orders from you.
                  </td>
                </tr>
              ) : (
                recent.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <Link href={`/seller/orders/${o.id}`} className={ox.orderLink}>
                        Order #{o.id}
                      </Link>
                      <div className={management.secondaryText}>{formatDateTime(o.created_at)}</div>
                    </td>
                    <td className={management.primaryText}>{o.buyer?.name ?? "—"}</td>
                    <td>
                      <OrderStatusBadge status={o.status} />
                    </td>
                    <td>
                      <PaymentStatusBadge status={o.payment_status} />
                    </td>
                    <td className={ox.money}>{money(o.payable)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className={ox.sectionHead}>
        <h2 className={ox.sectionTitle}>Shortcuts</h2>
      </div>
      <div className={shell.dashGrid}>
        {TILES.map((tile) => (
          <Link key={tile.href} href={tile.href} className={shell.dashTile}>
            <span className={shell.dashTileIcon} aria-hidden="true">
              {tile.icon}
            </span>
            <div className={shell.dashTileTitle}>{tile.title}</div>
            <p className={shell.dashTileText}>{tile.text}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
