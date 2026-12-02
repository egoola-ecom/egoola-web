"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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

const CATALOG_TYPES: { key: CatalogType; label: string }[] = [
  { key: "product", label: "Product" },
  { key: "service", label: "Gig" },
  { key: "job", label: "Job" },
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
    <div className={styles.tableWrap} style={{ padding: "1.25rem", marginBottom: "1rem" }}>
      <h3 className={styles.primaryText} style={{ marginBottom: "0.75rem" }}>
        This seller&apos;s own rate (overrides the platform default)
      </h3>
      {CATALOG_TYPES.map(({ key, label }) => {
        const own = rates.find((r) => r.catalog_type === key);
        return (
          <div key={key} style={{ marginBottom: "0.75rem", paddingBottom: "0.75rem", borderBottom: "1px solid #eee" }}>
            {editing === key ? (
              <div className={styles.formGrid}>
                <div className={styles.field}>
                  <label className={styles.label}>{label} type</label>
                  <select className={styles.input} value={rateType} onChange={(e) => setRateType(e.target.value as RateType)}>
                    <option value="percentage">Percentage</option>
                    <option value="fixed">Fixed</option>
                  </select>
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Rate</label>
                  <input className={styles.input} type="number" step="0.01" min="0" value={rateValue} onChange={(e) => setRateValue(e.target.value)} />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Cap (optional)</label>
                  <input className={styles.input} type="number" step="0.01" min="0" placeholder="No cap" value={capAmount} onChange={(e) => setCapAmount(e.target.value)} />
                </div>
                <div className={styles.formActions}>
                  <button type="button" className={styles.cancelButton} onClick={() => setEditing(null)} disabled={busy}>
                    Cancel
                  </button>
                  <button type="button" className={styles.submitButton} onClick={() => void save()} disabled={busy}>
                    {busy ? "Saving…" : "Save"}
                  </button>
                </div>
                {error && <p className={styles.fieldError}>{error}</p>}
              </div>
            ) : (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <span className={styles.primaryText}>{label}: </span>
                  {own ? (
                    <span>
                      {own.rate_value}
                      {own.rate_type === "percentage" ? "%" : ""} {own.cap_amount ? `(cap ${money(own.cap_amount)})` : ""}
                    </span>
                  ) : (
                    <span className={styles.secondaryText}>Using the platform default</span>
                  )}
                </div>
                <button type="button" className={styles.actionButton} onClick={() => startEdit(key)}>
                  {own ? "Change" : "Override"}
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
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
    <div className={styles.tableWrap} style={{ padding: "1.25rem", marginBottom: "1rem" }}>
      <h3 className={styles.primaryText} style={{ marginBottom: "0.5rem" }}>{title}</h3>
      {error && <p className={styles.errorBanner}>{error}</p>}
      {loading ? (
        <p className={styles.stateRow}>Loading…</p>
      ) : items.length === 0 ? (
        <p className={styles.stateRow}>Nothing selectable right now.</p>
      ) : (
        <>
          <table className={styles.table}>
            <thead>
              <tr>
                <th></th>
                <th>Order</th>
                <th>Catalog</th>
                <th className="text-right">{settlementKind === "settled" ? "Commission" : "Net to seller"}</th>
                <th>Eligible since</th>
              </tr>
            </thead>
            <tbody>
              {items.map((e) => (
                <tr key={e.id}>
                  <td>
                    <input type="checkbox" checked={selected.has(e.id)} onChange={() => toggle(e.id)} />
                  </td>
                  <td>{e.order_number ? `#${e.order_number}` : "—"}</td>
                  <td>{e.catalog_type}</td>
                  <td className="text-right">{money(settlementKind === "settled" ? e.commission_amount : e.seller_net_amount ?? "0")}</td>
                  <td>{new Date(e.eligible_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className={styles.formGrid} style={{ marginTop: "0.75rem" }}>
            <div className={`${styles.field} ${styles.formGridFull}`}>
              <label className={styles.label}>Notes</label>
              <textarea className={styles.textarea} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
          </div>
          {actionError && <p className={styles.fieldError}>{actionError}</p>}
          <div className={styles.formActions}>
            <span className={styles.secondaryText} style={{ marginRight: "auto" }}>
              {selected.size} selected — total {money(String(amount))}
            </span>
            <button
              type="button"
              className={styles.submitButton}
              disabled={busy || selected.size === 0}
              onClick={() => void submit()}
            >
              {busy ? "Submitting…" : settlementKind === "settled" ? "Record Commission Payment" : "Create Withdrawal"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export function CommissionSellerDetailClient({ sellerId }: { sellerId: number }) {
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

  return (
    <div>
      <p className="small mb-2">
        <Link href="/admin/commission/sellers">← All sellers</Link>
      </p>
      <div className={styles.pageHeading}>
        <div>
          <h1 className={styles.title}>{wallet.seller_name}</h1>
          <p className={styles.subtitle}>{wallet.seller_phone}</p>
        </div>
      </div>

      <div className={styles.tableWrap} style={{ padding: "1.25rem", marginBottom: "1rem" }}>
        <div className={styles.formGrid}>
          <div className={styles.field}>
            <label className={styles.label}>Due to platform (COD commission owed)</label>
            <p className={styles.primaryText}>{money(wallet.due_to_platform)}</p>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Platform due (owed to seller)</label>
            <p className={styles.primaryText}>{money(wallet.platform_due)}</p>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Total earning</label>
            <p className={styles.secondaryText}>{money(wallet.total_earning)}</p>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Total platform commission</label>
            <p className={styles.secondaryText}>{money(wallet.total_platform_commission)}</p>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Total settled to platform</label>
            <p className={styles.secondaryText}>{money(wallet.total_settled_to_platform)}</p>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Total paid out by platform</label>
            <p className={styles.secondaryText}>{money(wallet.total_paid_out_by_platform)}</p>
          </div>
        </div>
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
