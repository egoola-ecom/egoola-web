"use client";

import { useState } from "react";
import { SellerDetail, SellerInput, SellerMediaFor, SellerStatus } from "@/lib/accounts-api";
import { CatalogType, RateType, SellerCommissionRate } from "@/lib/admin-commission-api";
import { EducationEntry, ExperienceEntry } from "@/lib/profile-fields";
import { useGeographySelection } from "@/lib/use-geography-selection";
import { FieldErrors } from "@/lib/use-managed-list";
import { DocumentsSection, NewDocumentRow } from "../_shared/documents-section";
import { EducationRepeater } from "../_shared/education-repeater";
import { ExperienceRepeater } from "../_shared/experience-repeater";
import { GeographyFields } from "../_shared/geography-fields";
import { ProfilePictureField } from "../_shared/profile-picture-field";
import { FormSection, formPageStyles as fp } from "../_shared/form-page";
import { formatMoney, ReadonlyField } from "../_shared/readonly-field";
import { parseTagList, TagListField } from "../_shared/tag-list-field";
import { STATUS_LABELS, allowedAccountStatuses } from "./seller-badges";
import styles from "../management.module.css";

const STATUS_OPTIONS: { value: SellerStatus; label: string }[] = [
  { value: "active", label: STATUS_LABELS.active },
  { value: "inactive", label: STATUS_LABELS.inactive },
  { value: "suspended", label: STATUS_LABELS.suspended },
];

const MEDIA_FOR_OPTIONS: { value: SellerMediaFor; label: string }[] = [
  { value: "nid", label: "NID" },
  { value: "birth_certificate", label: "Birth Certificate" },
  { value: "certificate", label: "Certificate" },
  { value: "gallery_image", label: "Gallery Image" },
  { value: "gallery_video", label: "Gallery Video" },
  { value: "other", label: "Other" },
];

function formatVerified(value: string | null): string {
  return value ? `Verified ${new Date(value).toLocaleDateString()}` : "Not verified";
}

const CATALOG_TYPES: { key: CatalogType; label: string }[] = [
  { key: "product", label: "Product" },
  { key: "service", label: "Gig" },
  { key: "job", label: "Job" },
];

export interface CommissionRateFormValue {
  catalog_type: CatalogType;
  rate_type: RateType;
  rate_value: string;
  cap_amount: string | null;
}

interface CommissionRow {
  enabled: boolean;
  rate_type: RateType;
  rate_value: string;
  cap_amount: string;
}

function initialCommissionRows(rates?: SellerCommissionRate[]): Record<CatalogType, CommissionRow> {
  const find = (key: CatalogType) => rates?.find((r) => r.catalog_type === key);
  const rowFor = (key: CatalogType): CommissionRow => {
    const existing = find(key);
    return existing
      ? { enabled: true, rate_type: existing.rate_type, rate_value: existing.rate_value, cap_amount: existing.cap_amount ?? "" }
      : { enabled: false, rate_type: "percentage", rate_value: "0", cap_amount: "" };
  };
  return { product: rowFor("product"), service: rowFor("service"), job: rowFor("job") };
}

/** This seller's own commission-rate overrides — one row per catalog type,
 * each either "using the platform default" (unchecked) or a rate of its own.
 * Submitted separately from the seller record itself, via
 * POST /commission/rates/ (see onSubmit's second argument). */
function CommissionRatesSection({
  rows,
  onChange,
}: {
  rows: Record<CatalogType, CommissionRow>;
  onChange: (key: CatalogType, row: CommissionRow) => void;
}) {
  return (
    <div className={styles.formGrid}>
      {CATALOG_TYPES.map(({ key, label }) => {
        const row = rows[key];
        return (
          <div key={key} className={`${styles.field} ${styles.formGridFull}`} style={{ marginBottom: "0.5rem" }}>
            <label className={styles.checkboxField}>
              <input
                type="checkbox"
                checked={row.enabled}
                onChange={(event) => onChange(key, { ...row, enabled: event.target.checked })}
              />
              <span>{label}: give this seller their own rate (otherwise the platform default applies)</span>
            </label>
            {row.enabled && (
              <div className={styles.formGrid} style={{ marginTop: "0.5rem" }}>
                <div className={styles.field}>
                  <label className={styles.label}>Type</label>
                  <select
                    className={styles.select}
                    value={row.rate_type}
                    onChange={(event) => onChange(key, { ...row, rate_type: event.target.value as RateType })}
                  >
                    <option value="percentage">Percentage</option>
                    <option value="fixed">Fixed</option>
                  </select>
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Rate {row.rate_type === "percentage" ? "(%)" : "(amount)"}</label>
                  <input
                    className={styles.input}
                    type="number"
                    step="0.01"
                    min="0"
                    value={row.rate_value}
                    onChange={(event) => onChange(key, { ...row, rate_value: event.target.value })}
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Cap (optional)</label>
                  <input
                    className={styles.input}
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="No cap"
                    value={row.cap_amount}
                    onChange={(event) => onChange(key, { ...row, cap_amount: event.target.value })}
                  />
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function SellerForm({
  mode,
  initial,
  initialCommissionRates,
  fieldErrors,
  formError,
  submitting,
  onCancel,
  onSubmit,
}: {
  mode: "create" | "edit";
  initial?: SellerDetail | null;
  /** This seller's own rate overrides, if any — fetched by the page (edit
   * mode only; a new seller has none yet). */
  initialCommissionRates?: SellerCommissionRate[];
  fieldErrors: FieldErrors;
  formError: string | null;
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (input: SellerInput, commission: CommissionRateFormValue[]) => void;
}) {
  const [includeBusinessInfo, setIncludeBusinessInfo] = useState(
    Boolean(initial?.business_info),
  );
  const info = initial?.business_info;

  const [profilePicFile, setProfilePicFile] = useState<File | null>(null);
  const [removePic, setRemovePic] = useState(false);
  const [skillsText, setSkillsText] = useState((initial?.skills ?? []).join(", "));
  const [interestText, setInterestText] = useState((initial?.interest ?? []).join(", "));
  const [experience, setExperience] = useState<ExperienceEntry[]>(initial?.experience ?? []);
  const [education, setEducation] = useState<EducationEntry[]>(initial?.education ?? []);

  const geo = useGeographySelection({
    country: initial?.country ?? null,
    state: initial?.state ?? null,
    city: initial?.city ?? null,
    thana: initial?.thana ?? null,
  });

  const [phoneEdited, setPhoneEdited] = useState(false);
  // On an edit, the account status can only be one the verification status
  // allows (Pending is always Inactive, Rejected always Suspended, an Unverified
  // seller cannot be Active). A new seller is Verified by default: any choice.
  const statusOptions = initial
    ? STATUS_OPTIONS.filter((opt) => allowedAccountStatuses(initial.verification_status).includes(opt.value))
    : STATUS_OPTIONS;
  const [status, setStatus] = useState<SellerStatus>(
    initial && !statusOptions.some((opt) => opt.value === initial.status)
      ? (statusOptions[0]?.value ?? initial.status)
      : (initial?.status ?? "active"),
  );
  const [removedMediaIds, setRemovedMediaIds] = useState<number[]>([]);
  const [newDocuments, setNewDocuments] = useState<NewDocumentRow<SellerMediaFor>[]>([]);
  const [commissionRows, setCommissionRows] = useState<Record<CatalogType, CommissionRow>>(() =>
    initialCommissionRows(initialCommissionRates),
  );

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password") ?? "");

    const input: SellerInput = {
      name: String(data.get("name") ?? ""),
      email: String(data.get("email") ?? ""),
      phone: String(data.get("phone") ?? ""),
      status,
      skills: parseTagList(skillsText),
      interest: parseTagList(interestText),
      experience,
      education,
      present_address: String(data.get("present_address") ?? ""),
      permanent_address: String(data.get("permanent_address") ?? ""),
      country: geo.countryId,
      state: geo.stateId,
      city: geo.cityId,
      thana: geo.thanaId,
      media_delete_ids: removedMediaIds,
    };
    if (password) input.password = password;
    if (profilePicFile) input.profile_pic = profilePicFile;
    else if (removePic) input.remove_profile_pic = true;

    if (includeBusinessInfo) {
      const description = String(data.get("description") ?? "").trim();
      const publicEmail = String(data.get("public_email") ?? "").trim();
      input.info = {
        business_type: String(data.get("business_type") ?? ""),
        main_product: String(data.get("main_product") ?? ""),
        owner_name: String(data.get("owner_name") ?? ""),
        employees_range: String(data.get("employees_range") ?? ""),
        annual_revenue: String(data.get("annual_revenue") ?? ""),
        established_year: String(data.get("established_year") ?? ""),
        ...(description ? { description } : {}),
        ...(publicEmail ? { public_email: publicEmail } : {}),
      };
    }

    const docsWithFiles = newDocuments.filter((doc) => doc.file);
    if (docsWithFiles.length > 0) {
      input.media_for = docsWithFiles.map((doc) => doc.mediaFor);
      input.media_file = docsWithFiles.map((doc) => doc.file as File);
    }

    const commission: CommissionRateFormValue[] = CATALOG_TYPES.filter(({ key }) => commissionRows[key].enabled).map(
      ({ key }) => {
        const row = commissionRows[key];
        return {
          catalog_type: key,
          rate_type: row.rate_type,
          rate_value: row.rate_value,
          cap_amount: row.cap_amount.trim() === "" ? null : row.cap_amount,
        };
      },
    );

    onSubmit(input, commission);
  }

  return (
    <form onSubmit={handleSubmit}>
      {formError && <p className={fp.error} role="alert">{formError}</p>}

      <FormSection step={1} title="Account" description="Who the seller is and how they log in.">
      <div className={styles.formGrid}>
        <ProfilePictureField
          fallbackName={initial?.name ?? "New Seller"}
          initialUrl={initial?.profile_pic_url ?? null}
          onFileChange={setProfilePicFile}
          onRemoveChange={initial ? setRemovePic : undefined}
        />

        <div className={styles.field}>
          <label className={styles.label} htmlFor="name">
            Name
          </label>
          <input
            id="name"
            name="name"
            className={styles.input}
            defaultValue={initial?.name}
            required
          />
          {fieldErrors.name?.[0] && <p className={styles.fieldError}>{fieldErrors.name[0]}</p>}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="email">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            className={styles.input}
            defaultValue={initial?.email}
            required
          />
          {fieldErrors.email?.[0] && <p className={styles.fieldError}>{fieldErrors.email[0]}</p>}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="phone">
            Phone (the seller&apos;s login)
          </label>
          <input
            id="phone"
            name="phone"
            className={styles.input}
            defaultValue={initial?.phone}
            onChange={(event) => setPhoneEdited(event.target.value.trim() !== (initial?.phone ?? ""))}
            required
          />
          <p className={phoneEdited && mode === "edit" ? styles.fieldError : styles.secondaryText}>
            This is the seller&apos;s login number.
            {mode === "edit" &&
              " If you change it, the old number stops working at once and the seller must log in with the new one."}
          </p>
          {fieldErrors.phone?.[0] && <p className={styles.fieldError}>{fieldErrors.phone[0]}</p>}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="password">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            className={styles.input}
            required={mode === "create"}
            placeholder={mode === "edit" ? "••••••••" : undefined}
          />
          {mode === "edit" && (
            <span className={styles.fieldHint}>Leave blank to keep the current password.</span>
          )}
          {fieldErrors.password?.[0] && (
            <p className={styles.fieldError}>{fieldErrors.password[0]}</p>
          )}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="status">
            Status
          </label>
          <select
            id="status"
            name="status"
            className={styles.select}
            value={status}
            onChange={(event) => setStatus(event.target.value as SellerStatus)}
          >
            {statusOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {initial && statusOptions.length < STATUS_OPTIONS.length && (
            <span className={styles.fieldHint} data-testid="status-rule-hint">
              The account status follows the verification status ({initial.verification_status}), so
              only the choices the rules allow are listed. Change the verification on the seller&apos;s
              details page.
            </span>
          )}
        </div>

        {initial && (
          <>
            <ReadonlyField label="Email verification" value={formatVerified(initial.email_verified_at)} />
            <ReadonlyField label="Phone verification" value={formatVerified(initial.phone_verified_at)} />
            <ReadonlyField label="Wallet balance" value={formatMoney(initial.wallet_balance)} />
            <ReadonlyField label="Bonus balance" value={formatMoney(initial.bonus_balance)} />
          </>
        )}

      </div>
      </FormSection>

      <FormSection
        step={2}
        title="Commission"
        description="This seller's own commission rate, per catalog type. Leave unchecked to use the platform default."
        optional
      >
        <CommissionRatesSection
          rows={commissionRows}
          onChange={(key, row) => setCommissionRows((current) => ({ ...current, [key]: row }))}
        />
      </FormSection>

      <FormSection
        step={3}
        title="Business profile"
        description="What the seller sells and who runs the business."
        optional
      >
        <label className={styles.checkboxField}>
          <input
            type="checkbox"
            checked={includeBusinessInfo}
            onChange={(event) => setIncludeBusinessInfo(event.target.checked)}
          />
          <span>Include business profile</span>
        </label>

        {includeBusinessInfo && (
          <div className={styles.formGrid} style={{ marginTop: "1rem" }}>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="business_type">
                Business type
              </label>
              <input
                id="business_type"
                name="business_type"
                className={styles.input}
                defaultValue={info?.business_type}
                required
              />
              {fieldErrors.business_type?.[0] && (
                <p className={styles.fieldError}>{fieldErrors.business_type[0]}</p>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="main_product">
                Main product
              </label>
              <input
                id="main_product"
                name="main_product"
                className={styles.input}
                defaultValue={info?.main_product}
                required
              />
              {fieldErrors.main_product?.[0] && (
                <p className={styles.fieldError}>{fieldErrors.main_product[0]}</p>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="owner_name">
                Owner name
              </label>
              <input
                id="owner_name"
                name="owner_name"
                className={styles.input}
                defaultValue={info?.owner_name}
                required
              />
              {fieldErrors.owner_name?.[0] && (
                <p className={styles.fieldError}>{fieldErrors.owner_name[0]}</p>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="employees_range">
                Employees
              </label>
              <input
                id="employees_range"
                name="employees_range"
                className={styles.input}
                placeholder="e.g. 1-10"
                defaultValue={info?.employees_range}
                required
              />
              {fieldErrors.employees_range?.[0] && (
                <p className={styles.fieldError}>{fieldErrors.employees_range[0]}</p>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="annual_revenue">
                Annual revenue
              </label>
              <input
                id="annual_revenue"
                name="annual_revenue"
                className={styles.input}
                placeholder="e.g. < $50,000"
                defaultValue={info?.annual_revenue}
                required
              />
              {fieldErrors.annual_revenue?.[0] && (
                <p className={styles.fieldError}>{fieldErrors.annual_revenue[0]}</p>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="established_year">
                Established year
              </label>
              <input
                id="established_year"
                name="established_year"
                className={styles.input}
                defaultValue={info?.established_year}
                required
              />
              {fieldErrors.established_year?.[0] && (
                <p className={styles.fieldError}>{fieldErrors.established_year[0]}</p>
              )}
            </div>

            <div className={`${styles.field} ${styles.formGridFull}`}>
              <label className={styles.label} htmlFor="description">
                Description (optional)
              </label>
              <textarea
                id="description"
                name="description"
                className={styles.textarea}
                defaultValue={info?.description ?? ""}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="public_email">
                Public email (optional)
              </label>
              <input
                id="public_email"
                name="public_email"
                type="email"
                className={styles.input}
                defaultValue={info?.public_email ?? ""}
              />
            </div>
          </div>
        )}
      </FormSection>

      <FormSection step={4} title="Address" description="Where the seller is based.">
      <div className={styles.formGrid}>

        <div className={`${styles.field} ${styles.formGridFull}`}>
          <label className={styles.label} htmlFor="present_address">
            Present address
          </label>
          <textarea
            id="present_address"
            name="present_address"
            className={styles.textarea}
            defaultValue={initial?.present_address ?? ""}
          />
        </div>

        <div className={`${styles.field} ${styles.formGridFull}`}>
          <label className={styles.label} htmlFor="permanent_address">
            Permanent address
          </label>
          <textarea
            id="permanent_address"
            name="permanent_address"
            className={styles.textarea}
            defaultValue={initial?.permanent_address ?? ""}
          />
        </div>

        <GeographyFields geo={geo} />
      </div>
      </FormSection>

      <FormSection step={5} title="Skills & interests" description="Separate items with commas." optional>
      <div className={styles.formGrid}>

        <TagListField
          id="skills"
          label="Skills"
          value={skillsText}
          onChange={setSkillsText}
          placeholder="Comma-separated, e.g. Negotiation, Inventory Management"
        />
        <TagListField
          id="interest"
          label="Interests"
          value={interestText}
          onChange={setInterestText}
          placeholder="Comma-separated"
        />

      </div>
      </FormSection>

      <FormSection step={6} title="Work experience" description="Previous jobs and roles." optional>
        <ExperienceRepeater idPrefix="exp" value={experience} onChange={setExperience} />
      </FormSection>

      <FormSection step={7} title="Education" description="Degrees and institutions." optional>
        <EducationRepeater idPrefix="edu" value={education} onChange={setEducation} />
      </FormSection>

      <FormSection step={8} title="Documents" description="NID, certificates and other files." optional>
      <div className={styles.formGrid}>
        <DocumentsSection
          idPrefix="seller"
          existingMedia={initial?.media ?? []}
          mediaForOptions={MEDIA_FOR_OPTIONS}
          removedMediaIds={removedMediaIds}
          onToggleRemove={(id) =>
            setRemovedMediaIds((ids) =>
              ids.includes(id) ? ids.filter((existing) => existing !== id) : [...ids, id],
            )
          }
          newDocuments={newDocuments}
          onChangeNewDocuments={setNewDocuments}
        />
      </div>
      </FormSection>

      <div className={fp.actions}>
        <span className={fp.actionsNote}>
          {mode === "create" ? "A new seller starts as Verified." : "Only the fields you change are updated."}
        </span>
        <button
          type="button"
          className={styles.cancelButton}
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </button>
        <button type="submit" className={styles.submitButton} disabled={submitting}>
          {submitting ? "Saving…" : mode === "create" ? "Create Seller" : "Save Changes"}
        </button>
      </div>
    </form>
  );
}
