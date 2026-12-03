"use client";

import { useEffect, useState } from "react";
import {
  CatalogType,
  PlatformSetting,
  RateType,
  changePlatformRates,
  getPlatformSettings,
} from "@/lib/admin-commission-api";
import { apiErrorDetail } from "@/lib/api";
import styles from "../../management.module.css";
import { formPageStyles as fp } from "../../_shared/form-page";
import c from "./commission-settings.module.css";

const TYPES: { key: CatalogType; label: string; icon: string; blurb: string }[] = [
  { key: "product", label: "Product", icon: "📦", blurb: "Taken from every product order a seller delivers." },
  { key: "service", label: "Gig", icon: "🛠️", blurb: "Taken from every gig order a seller completes." },
  { key: "job", label: "Job", icon: "💼", blurb: "Taken from the hired bid of a buyer's job." },
];

const SAMPLE = 1000;

/** What the platform keeps on a SAMPLE-sized order under this setting. */
function sampleCommission(rateType: RateType, rateValue: string, capAmount: string): number | null {
  const rate = Number(rateValue);
  if (!Number.isFinite(rate) || rateValue.trim() === "") return null;
  let amount = rateType === "percentage" ? (SAMPLE * rate) / 100 : rate;
  const cap = Number(capAmount);
  if (capAmount.trim() !== "" && Number.isFinite(cap)) amount = Math.min(amount, cap);
  return amount;
}

function RateCard({
  label, icon, blurb, rateType, rateValue, capAmount, onChange,
}: {
  label: string;
  icon: string;
  blurb: string;
  rateType: RateType;
  rateValue: string;
  capAmount: string;
  onChange: (next: { rateType: RateType; rateValue: string; capAmount: string }) => void;
}) {
  const id = `commission-${label.toLowerCase()}`;
  const example = sampleCommission(rateType, rateValue, capAmount);
  return (
    <section className={fp.card}>
      <div className={`${fp.cardHead} ${c.cardHeadTop}`}>
        <span className={c.icon} aria-hidden="true">
          {icon}
        </span>
        <div>
          <h2 className={fp.cardTitle}>{label} commission</h2>
          <p className={fp.cardDesc}>{blurb}</p>
        </div>
        <div className={c.seg} role="group" aria-label={`${label} commission type`}>
          {(["percentage", "fixed"] as RateType[]).map((value) => (
            <button
              key={value}
              type="button"
              className={c.segBtn}
              aria-pressed={rateType === value}
              onClick={() => onChange({ rateType: value, rateValue, capAmount })}
            >
              {value === "percentage" ? "Percentage" : "Fixed amount"}
            </button>
          ))}
        </div>
      </div>

      <div className={c.row}>
        <div>
          <label className={c.label} htmlFor={`${id}-rate`}>
            Rate
          </label>
          <div className={c.inputWrap}>
            <input
              id={`${id}-rate`}
              className={c.input}
              type="number"
              step="0.01"
              min="0"
              value={rateValue}
              onChange={(e) => onChange({ rateType, rateValue: e.target.value, capAmount })}
            />
            <span className={c.suffix}>{rateType === "percentage" ? "%" : "৳"}</span>
          </div>
          <p className={c.hint}>
            {rateType === "percentage" ? "Share of the order the platform keeps." : "Flat amount kept per order."}
          </p>
        </div>
        <div>
          <label className={c.label} htmlFor={`${id}-cap`}>
            Cap <span style={{ textTransform: "none", fontWeight: 500, color: "#78897f" }}>(optional)</span>
          </label>
          <div className={c.inputWrap}>
            <input
              id={`${id}-cap`}
              className={c.input}
              type="number"
              step="0.01"
              min="0"
              placeholder="No cap"
              value={capAmount}
              onChange={(e) => onChange({ rateType, rateValue, capAmount: e.target.value })}
            />
            <span className={c.suffix}>৳</span>
          </div>
          <p className={c.hint}>The most the platform keeps on one order. Leave empty for no limit.</p>
        </div>
      </div>

      <div className={c.preview}>
        <span>Example: on a ৳{SAMPLE.toLocaleString()} order the platform keeps</span>
        <span className={c.previewValue}>
          {example == null ? "—" : `৳${example.toLocaleString(undefined, { maximumFractionDigits: 2 })}`}
        </span>
      </div>
    </section>
  );
}

export function CommissionSettingsClient() {
  const [settings, setSettings] = useState<PlatformSetting | null>(null);
  const [rows, setRows] = useState<Record<CatalogType, { rateType: RateType; rateValue: string; capAmount: string }>>({
    product: { rateType: "percentage", rateValue: "0", capAmount: "" },
    service: { rateType: "percentage", rateValue: "0", capAmount: "" },
    job: { rateType: "percentage", rateValue: "0", capAmount: "" },
  });
  const [returnWindowDays, setReturnWindowDays] = useState("10");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    getPlatformSettings()
      .then((s) => {
        setSettings(s);
        setRows({
          product: { rateType: s.product_commission_type, rateValue: s.product_commission_rate, capAmount: s.product_commission_cap ?? "" },
          service: { rateType: s.gig_commission_type, rateValue: s.gig_commission_rate, capAmount: s.gig_commission_cap ?? "" },
          job: { rateType: s.job_commission_type, rateValue: s.job_commission_rate, capAmount: s.job_commission_cap ?? "" },
        });
        setReturnWindowDays(String(s.return_window_days));
      })
      .catch(() => setError("Couldn't load commission settings."))
      .finally(() => setLoading(false));
  }, []);

  async function submit() {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const changes = TYPES.map(({ key }) => ({
        catalog_type: key,
        rate_type: rows[key].rateType,
        rate_value: rows[key].rateValue,
        cap_amount: rows[key].capAmount.trim() === "" ? null : rows[key].capAmount,
      }));
      const updated = await changePlatformRates(changes, Number(returnWindowDays));
      setSettings(updated);
      setNotice("Saved.");
    } catch (err) {
      setError(apiErrorDetail(err) ?? "Couldn't save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className={styles.stateRow}>Loading…</p>;

  return (
    <div className={fp.page}>
      <div className={fp.head}>
        <h1 className={fp.title}>Commission Settings</h1>
        <p className={fp.subtitle}>
          What the platform keeps from each catalog type, and how long a commission is held back after delivery.
        </p>
      </div>

      {error && (
        <p className={fp.error} role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className={c.notice} role="status">
          {notice}
        </p>
      )}

      {TYPES.map(({ key, label, icon, blurb }) => (
        <RateCard
          key={key}
          label={label}
          icon={icon}
          blurb={blurb}
          rateType={rows[key].rateType}
          rateValue={rows[key].rateValue}
          capAmount={rows[key].capAmount}
          onChange={(next) => setRows((current) => ({ ...current, [key]: next }))}
        />
      ))}

      <section className={fp.card}>
        <div className={`${fp.cardHead} ${c.cardHeadTop}`}>
          <span className={c.icon} aria-hidden="true">
            ⏳
          </span>
          <div>
            <h2 className={fp.cardTitle}>Return protection</h2>
            <p className={fp.cardDesc}>How long a commission is held back after an order is delivered.</p>
          </div>
        </div>
        <div style={{ maxWidth: "18rem" }}>
          <label className={c.label} htmlFor="commission-return-days">
            Window
          </label>
          <div className={c.inputWrap}>
            <input
              id="commission-return-days"
              className={c.input}
              type="number"
              min="0"
              value={returnWindowDays}
              onChange={(e) => setReturnWindowDays(e.target.value)}
            />
            <span className={c.suffix}>days</span>
          </div>
          <p className={c.hint}>
            A commission event isn&apos;t selectable for a Withdrawal or Commission Payment until this many days
            after the order was delivered or completed.
          </p>
        </div>
      </section>

      <div className={fp.actions}>
        <span className={c.updated}>
          {settings ? `Last updated ${new Date(settings.updated_at).toLocaleString()}` : ""}
        </span>
        <button type="button" className={styles.submitButton} disabled={saving} onClick={() => void submit()}>
          {saving ? "Saving…" : "Save settings"}
        </button>
      </div>
    </div>
  );
}
