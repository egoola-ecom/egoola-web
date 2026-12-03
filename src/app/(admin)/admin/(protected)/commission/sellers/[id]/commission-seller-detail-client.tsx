"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CatalogType,
  CommissionEvent,
  RateType,
  SellerCommissionRate,
  SellerWallet,
  createCommissionPayment,
  createWithdrawal,
  getWallet,
  listCommissionEvents,
  listSellerRates,
  setSellerRate,
} from "@/lib/admin-commission-api";
import { apiErrorDetail } from "@/lib/api";
import { useCursorList } from "@/lib/use-cursor-list";
import styles from "../../../management.module.css";
import detail from "../../../sellers/seller-detail.module.css";
import c from "../../settings/commission-settings.module.css";

const CATALOG_TYPES: { key: CatalogType; label: string; icon: string }[] = [
  { key: "product", label: "Product", icon: "📦" },
  { key: "service", label: "Gig", icon: "🛠️" },
  { key: "job", label: "Job", icon: "💼" },
];

function money(v: string) {
  return Number(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function RateForm({ sellerId, rates, onSaved }: { sellerId: number; rates: SellerCommissionRate[]; onSaved: () => void }) {
  const [editing, setEditing] = useState<CatalogType | null>(null);
  const [rateType, setRateType] = useState<RateType>("percentage");
  const [rateValue, setRateValue] = useState("0");
  const [capAmount, setCapAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function startEdit(key: CatalogType) {
    const own = rates.find((r) => r.catalog_type === key);
    setEditing(key);
    setRateType(own?.rate_type ?? "percentage");
    setRateValue(own?.rate_value ?? "0");
    setCapAmount(own?.cap_amount ?? "");
    setError(null);
  }

  async function save() {
    if (!editing) return;
    setBusy(true);
    setError(null);
    try {
      await setSellerRate({
        seller: sellerId, catalog_type: editing, rate_type: rateType, rate_value: rateValue,
        cap_amount: capAmount.trim() === "" ? null : capAmount,
      });
      setEditing(null);
      onSaved();
    } catch (err) {
      setError(apiErrorDetail(err) ?? "Couldn't save this rate. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={detail.card}>
      <div className={detail.cardHead}>
        <h2 className={detail.cardTitle}>Commission rates</h2>
        <p className={detail.cardDesc}>
          This seller&apos;s own rate overrides the platform default for that type.
        </p>
      </div>
      <div style={{ display: "grid", gap: "0.75rem" }}>
        {CATALOG_TYPES.map(({ key, label, icon }) => {
          const own = rates.find((r) => r.catalog_type === key);
          return (
            <div key={key} className={detail.subCard} style={{ marginTop: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.85rem", flexWrap: "wrap" }}>
                <span className={c.icon} aria-hidden="true">
                  {icon}
                </span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, color: "#0f1f18" }}>{label}</div>
                  <div style={{ fontSize: "0.85rem", color: "#5d6f65" }}>
                    {own ? (
                      <>
                        <strong style={{ color: "#0f1f18" }}>
                          {own.rate_value}
                          {own.rate_type === "percentage" ? "%" : " ৳ fixed"}
                        </strong>
                        {own.cap_amount ? ` · cap ${money(own.cap_amount)}` : ""}
                      </>
                    ) : (
                      "Using the platform default"
                    )}
                  </div>
                </div>
                <span className={`${detail.badge} ${own ? detail.bGreen : detail.bGray}`} style={{ marginLeft: "auto" }}>
                  {own ? "Own rate" : "Platform default"}
                </span>
                {editing !== key && (
                  <button type="button" className={detail.btn} onClick={() => startEdit(key)}>
                    {own ? "Change" : "Override"}
                  </button>
                )}
              </div>

              {editing === key && (
                <div style={{ marginTop: "1rem", paddingTop: "1rem", borderTop: "1px solid #e4eae6" }}>
                  <div className={c.seg} role="group" aria-label={`${label} commission type`}>
                    {(["percentage", "fixed"] as RateType[]).map((value) => (
                      <button
                        key={value}
                        type="button"
                        className={c.segBtn}
                        aria-pressed={rateType === value}
                        onClick={() => setRateType(value)}
                      >
                        {value === "percentage" ? "Percentage" : "Fixed amount"}
                      </button>
                    ))}
                  </div>
                  <div className={c.row}>
                    <div>
                      <label className={c.label} htmlFor={`rate-${key}`}>
                        Rate
                      </label>
                      <div className={c.inputWrap}>
                        <input
                          id={`rate-${key}`}
                          className={c.input}
                          type="number"
                          step="0.01"
                          min="0"
                          value={rateValue}
                          onChange={(e) => setRateValue(e.target.value)}
                        />
                        <span className={c.suffix}>{rateType === "percentage" ? "%" : "৳"}</span>
                      </div>
                    </div>
                    <div>
                      <label className={c.label} htmlFor={`cap-${key}`}>
                        Cap <span style={{ textTransform: "none", fontWeight: 500, color: "#78897f" }}>(optional)</span>
                      </label>
                      <div className={c.inputWrap}>
                        <input
                          id={`cap-${key}`}
                          className={c.input}
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="No cap"
                          value={capAmount}
                          onChange={(e) => setCapAmount(e.target.value)}
                        />
                        <span className={c.suffix}>৳</span>
                      </div>
                    </div>
                  </div>
                  {error && (
                    <p className={detail.error} role="alert" style={{ marginTop: "0.9rem", marginBottom: 0 }}>
                      {error}
                    </p>
                  )}
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", marginTop: "1rem" }}>
                    <button type="button" className={detail.btn} onClick={() => setEditing(null)} disabled={busy}>
                      Cancel
                    </button>
                    <button type="button" className={`${detail.btn} ${detail.btnPrimary}`} onClick={() => void save()} disabled={busy}>
                      {busy ? "Saving…" : "Save rate"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function EventPicker({
  sellerId,
  settlementKind,
  title,
  onDone,
}: {
  sellerId: number;
  settlementKind: "settled" | "paid_out";
  title: string;
  onDone: () => void;
}) {
  const { items, loading, error, refetch } = useCursorList<CommissionEvent>(
    listCommissionEvents, "", { seller: String(sellerId), settlement_kind: settlementKind, selectable: "true" },
  );
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  function toggle(id: number) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const amount = items
    .filter((e) => selected.has(e.id))
    .reduce((sum, e) => sum + Number(settlementKind === "settled" ? e.commission_amount : e.seller_net_amount), 0);

  async function submit() {
    setBusy(true);
    setActionError(null);
    try {
      const input = { seller: sellerId, commission_events: Array.from(selected), notes: notes.trim() || undefined };
      if (settlementKind === "settled") await createCommissionPayment(input);
      else await createWithdrawal(input);
      setSelected(new Set());
      setNotes("");
      refetch();
      onDone();
    } catch (err) {
      setActionError(apiErrorDetail(err) ?? "Couldn't complete this action. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={detail.card}>
      <div className={detail.cardHead}>
        <h2 className={detail.cardTitle}>{title}</h2>
        <p className={detail.cardDesc}>
          {settlementKind === "settled"
            ? "Pick the orders whose commission the seller has paid, then record the payment."
            : "Pick the orders you are paying the seller for, then create the withdrawal."}
        </p>
      </div>
      {error && <p className={detail.error}>{error}</p>}
      {loading ? (
        <p className={detail.empty}>Loading…</p>
      ) : items.length === 0 ? (
        <p className={detail.empty}>Nothing selectable right now.</p>
      ) : (
        <>
          <div className={detail.tableWrap}>
            <table className={detail.table}>
              <thead>
                <tr>
                  <th style={{ width: "2.5rem" }}></th>
                  <th>Order</th>
                  <th>Catalog</th>
                  <th style={{ textAlign: "right" }}>{settlementKind === "settled" ? "Commission" : "Net to seller"}</th>
                  <th>Eligible since</th>
                </tr>
              </thead>
              <tbody>
                {items.map((e) => (
                  <tr key={e.id} style={selected.has(e.id) ? { background: "#f1faf5" } : undefined}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selected.has(e.id)}
                        onChange={() => toggle(e.id)}
                        style={{ accentColor: "#1ebf74" }}
                        aria-label={`Select order ${e.order_number ?? e.id}`}
                      />
                    </td>
                    <td style={{ fontWeight: 600 }}>{e.order_number ? `#${e.order_number}` : "—"}</td>
                    <td style={{ textTransform: "capitalize" }}>{e.catalog_type}</td>
                    <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: 600 }}>
                      {money(settlementKind === "settled" ? e.commission_amount : e.seller_net_amount ?? "0")}
                    </td>
                    <td>{new Date(e.eligible_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ marginTop: "1.1rem" }}>
            <label className={detail.fieldLabel} htmlFor={`notes-${settlementKind}`}>
              Notes <span style={{ textTransform: "none", fontWeight: 500, color: "#78897f" }}>(optional)</span>
            </label>
            <textarea
              id={`notes-${settlementKind}`}
              className={detail.textarea}
              style={{ marginTop: 0 }}
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          {actionError && (
            <p className={detail.error} role="alert" style={{ marginTop: "0.9rem", marginBottom: 0 }}>
              {actionError}
            </p>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap", marginTop: "1.1rem" }}>
            <span style={{ marginRight: "auto", color: "#5d6f65" }}>
              <strong style={{ color: "#0f1f18" }}>{selected.size}</strong> selected · total{" "}
              <strong style={{ color: "#0d7a4b" }}>{money(String(amount))}</strong>
            </span>
            <button
              type="button"
              className={`${detail.btn} ${detail.btnPrimary}`}
              disabled={busy || selected.size === 0}
              onClick={() => void submit()}
            >
              {busy ? "Submitting…" : settlementKind === "settled" ? "Record Commission Payment" : "Create Withdrawal"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}

export function CommissionSellerDetailClient({ sellerId }: { sellerId: number }) {
  const router = useRouter();
  const [wallet, setWallet] = useState<SellerWallet | null>(null);
  const [rates, setRates] = useState<SellerCommissionRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    Promise.all([getWallet(sellerId), listSellerRates(sellerId)])
      .then(([w, r]) => {
        setWallet(w);
        setRates(r.results);
        setError(null);
      })
      .catch(() => setError("Couldn't load this seller's commission data."))
      .finally(() => setLoading(false));
  }, [sellerId, refreshKey]);

  if (loading && !wallet) return <p className={styles.stateRow}>Loading…</p>;
  if (error) return <p className={styles.errorBanner}>{error}</p>;
  if (!wallet) return null;

  const owes = Number(wallet.due_to_platform) > 0;
  const owed = Number(wallet.platform_due) > 0;
  const tiles: { label: string; value: string; hint?: string; tone?: "warn" | "good" }[] = [
    { label: "Due to platform", value: money(wallet.due_to_platform), hint: "COD commission owed", tone: owes ? "warn" : undefined },
    { label: "Platform due", value: money(wallet.platform_due), hint: "Owed to the seller", tone: owed ? "good" : undefined },
    { label: "Total earning", value: money(wallet.total_earning) },
    { label: "Platform commission", value: money(wallet.total_platform_commission), hint: "Total taken" },
    { label: "Settled to platform", value: money(wallet.total_settled_to_platform) },
    { label: "Paid out by platform", value: money(wallet.total_paid_out_by_platform) },
  ];

  return (
    <div className={detail.page}>
      <button type="button" className={detail.back} onClick={() => router.push("/admin/commission/sellers")}>
        ← All sellers
      </button>

      <header className={detail.header}>
        <span className={detail.avatar}>{wallet.seller_name.trim().charAt(0).toUpperCase() || "S"}</span>
        <div className={detail.headerMain}>
          <h1 className={detail.name}>{wallet.seller_name}</h1>
          <div className={detail.contact}>
            <span>{wallet.seller_phone}</span>
          </div>
          <div className={detail.badges}>
            {owes && <span className={`${detail.badge} ${detail.bAmber}`}>Owes the platform</span>}
            {owed && <span className={`${detail.badge} ${detail.bBlue}`}>Platform owes seller</span>}
            {!owes && !owed && <span className={`${detail.badge} ${detail.bGreen}`}>Settled up</span>}
          </div>
        </div>
        <div className={detail.headerActions}>
          <Link href={`/admin/sellers/${sellerId}`} className={detail.btn}>
            Open seller
          </Link>
        </div>
      </header>

      <div className={detail.stats} style={{ gridTemplateColumns: "repeat(auto-fit, minmax(16rem, 1fr))" }}>
        {tiles.map((t) => (
          <div key={t.label} className={detail.stat} style={t.tone === "warn" ? { borderColor: "#f5d9a8", background: "#fffbf1" } : t.tone === "good" ? { borderColor: "#b7ebcf", background: "#f4fcf8" } : undefined}>
            <p className={detail.statLabel}>{t.label}</p>
            <p className={detail.statValue} style={t.tone === "warn" ? { color: "#b25e09" } : t.tone === "good" ? { color: "#0d7a4b" } : undefined}>
              {t.value}
            </p>
            {t.hint && <p className={detail.hint} style={{ marginTop: "0.1rem" }}>{t.hint}</p>}
          </div>
        ))}
      </div>

      <RateForm sellerId={sellerId} rates={rates} onSaved={() => setRefreshKey((k) => k + 1)} />

      <EventPicker
        sellerId={sellerId}
        settlementKind="settled"
        title="COD commission the seller owes the platform"
        onDone={() => setRefreshKey((k) => k + 1)}
      />
      <EventPicker
        sellerId={sellerId}
        settlementKind="paid_out"
        title="Gateway earnings the platform owes the seller"
        onDone={() => setRefreshKey((k) => k + 1)}
      />
    </div>
  );
}
