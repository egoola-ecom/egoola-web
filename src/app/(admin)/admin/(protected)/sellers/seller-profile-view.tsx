"use client";

import { SellerDetail } from "@/lib/accounts-api";
import { useResolvedLocation } from "../_shared/use-resolved-location";
import styles from "./seller-detail.module.css";

function Item({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`${styles.item} ${wide ? styles.gridWide : ""}`}>
      <dt>{label}</dt>
      <dd>{children === "" || children == null ? <span className={styles.muted}>—</span> : children}</dd>
    </div>
  );
}

function Chips({ values }: { values: string[] }) {
  if (values.length === 0) return <span className={styles.muted}>—</span>;
  return (
    <span className={styles.chips}>
      {values.map((v) => (
        <span key={v} className={styles.chip}>
          {v}
        </span>
      ))}
    </span>
  );
}

function Verified({ at }: { at: string | null }) {
  return at ? (
    <span className={`${styles.verifiedTick} ${styles.tickOk}`}>✓ Verified {new Date(at).toLocaleDateString()}</span>
  ) : (
    <span className={`${styles.verifiedTick} ${styles.tickNo}`}>Not verified</span>
  );
}

/** Read-only display of everything a Seller Details page shows beyond the
 * header, balances and review panel. Editing happens on the Seller Update page. */
export function SellerProfileView({ seller }: { seller: SellerDetail }) {
  const location = useResolvedLocation(seller);
  const info = seller.business_info;
  const experience = seller.experience ?? [];
  const education = seller.education ?? [];

  return (
    <div className={styles.card}>
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle}>Profile</h2>
        <p className={styles.cardDesc}>Read-only. Use Edit seller to change any of this.</p>
      </div>

      <section className={styles.sectionFirst}>
        <h3 className={styles.sectionTitle}>Account</h3>
        <dl className={styles.grid}>
          <Item label="Email">
            {seller.email}
            <Verified at={seller.email_verified_at} />
          </Item>
          <Item label="Phone">
            {seller.phone}
            <Verified at={seller.phone_verified_at} />
          </Item>
          <Item label="Last requested">
            {seller.requested_at ? new Date(seller.requested_at).toLocaleString() : ""}
          </Item>
          <Item label="Seller request">
            {seller.is_seller_request ? "Waiting for a decision" : "Already handled"}
          </Item>
        </dl>
      </section>

      {info && (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Business</h3>
          <dl className={styles.grid}>
            <Item label="Business type">{info.business_type}</Item>
            <Item label="Main product">{info.main_product}</Item>
            <Item label="Owner name">{info.owner_name}</Item>
            <Item label="Employees">{info.employees_range}</Item>
            <Item label="Annual revenue">{info.annual_revenue}</Item>
            <Item label="Established">{info.established_year}</Item>
            {info.public_email && <Item label="Public email">{info.public_email}</Item>}
            {info.description && (
              <Item label="Description" wide>
                {info.description}
              </Item>
            )}
          </dl>
        </section>
      )}

      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>Address</h3>
        <dl className={styles.grid}>
          <Item label="Present address">{seller.present_address}</Item>
          <Item label="Permanent address">{seller.permanent_address}</Item>
          <Item label="Location">{location}</Item>
        </dl>
      </section>

      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>Skills &amp; interests</h3>
        <dl className={styles.grid}>
          <Item label="Skills" wide>
            <Chips values={seller.skills ?? []} />
          </Item>
          <Item label="Interests" wide>
            <Chips values={seller.interest ?? []} />
          </Item>
        </dl>
      </section>

      {experience.length > 0 && (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Work experience</h3>
          <div className={styles.entries}>
            {experience.map((exp, index) => (
              <div key={index} className={styles.entry}>
                <p className={styles.entryTitle}>
                  {exp.title} <span className={styles.muted}>· {exp.company}</span>
                </p>
                <p className={styles.entryMeta}>
                  {exp.from} – {exp.to || "Present"}
                </p>
                {exp.description && <p className={styles.entryText}>{exp.description}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {education.length > 0 && (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Education</h3>
          <div className={styles.entries}>
            {education.map((edu, index) => (
              <div key={index} className={styles.entry}>
                <p className={styles.entryTitle}>{edu.degree}</p>
                <p className={styles.entryMeta}>
                  {edu.institution}
                  {edu.year ? ` · ${edu.year}` : ""}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
