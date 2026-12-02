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

const TYPES: { key: CatalogType; label: string; type: keyof PlatformSetting; rate: keyof PlatformSetting; cap: keyof PlatformSetting }[] = [
  { key: "product", label: "Product", type: "product_commission_type", rate: "product_commission_rate", cap: "product_commission_cap" },
  { key: "service", label: "Gig", type: "gig_commission_type", rate: "gig_commission_rate", cap: "gig_commission_cap" },
  { key: "job", label: "Job", type: "job_commission_type", rate: "job_commission_rate", cap: "job_commission_cap" },
];

function RateRow({
  label, rateType, rateValue, capAmount, onChange,
}: {
  label: string;
  rateType: RateType;
  rateValue: string;
  capAmount: string;
  onChange: (next: { rateType: RateType; rateValue: string; capAmount: string }) => void;
}) {
  return (
    <div className={styles.formGrid} style={{ marginBottom: "1rem" }}>
      <div className={styles.field}>
        <label className={styles.label}>{label} type</label>
        <select
          className={styles.input}
          value={rateType}
          onChange={(e) => onChange({ rateType: e.target.value as RateType, rateValue, capAmount })}
        >
          <option value="percentage">Percentage</option>
          <option value="fixed">Fixed</option>
        </select>
      </div>
      <div className={styles.field}>
        <label className={styles.label}>{label} rate {rateType === "percentage" ? "(%)" : "(amount)"}</label>
        <input
          className={styles.input}
          type="number"
          step="0.01"
          min="0"
          value={rateValue}
          onChange={(e) => onChange({ rateType, rateValue: e.target.value, capAmount })}
        />
      </div>
      <div className={styles.field}>
        <label className={styles.label}>{label} cap (optional)</label>
        <input
          className={styles.input}
          type="number"
          step="0.01"
          min="0"
          placeholder="No cap"
          value={capAmount}
          onChange={(e) => onChange({ rateType, rateValue, capAmount: e.target.value })}
        />
      </div>
    </div>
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
    <div>
      <div className={styles.pageHeading}>
        <div>
          <h1 className={styles.title}>Commission Settings</h1>
          <p className={styles.subtitle}>Platform-wide commission rates per catalog type, and the return-protection window.</p>
        </div>
      </div>

      {error && <p className={styles.errorBanner}>{error}</p>}
      {notice && <p className={styles.stateRow}>{notice}</p>}

      <div className={styles.tableWrap} style={{ padding: "1.5rem" }}>
        {TYPES.map(({ key, label }) => (
          <RateRow
            key={key}
            label={label}
            rateType={rows[key].rateType}
            rateValue={rows[key].rateValue}
            capAmount={rows[key].capAmount}
            onChange={(next) => setRows((current) => ({ ...current, [key]: next }))}
          />
        ))}

        <div className={styles.field} style={{ maxWidth: "280px" }}>
          <label className={styles.label}>Return-protection window (days)</label>
          <input
            className={styles.input}
            type="number"
            min="0"
            value={returnWindowDays}
            onChange={(e) => setReturnWindowDays(e.target.value)}
          />
          <p className={styles.fieldHint}>
            A commission event isn&apos;t selectable for a Withdrawal or Commission Payment until this many days after
            the order was delivered/completed.
          </p>
        </div>

        <div className={styles.formActions} style={{ marginTop: "1rem" }}>
          <button type="button" className={styles.submitButton} disabled={saving} onClick={() => void submit()}>
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>

      {settings && (
        <p className={styles.secondaryText} style={{ marginTop: "0.75rem" }}>
          Last updated {new Date(settings.updated_at).toLocaleString()}
        </p>
      )}
    </div>
  );
}
