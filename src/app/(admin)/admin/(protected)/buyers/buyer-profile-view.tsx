"use client";

import { BuyerDetail } from "@/lib/accounts-api";
import { resolveMediaUrl } from "@/lib/env";
import { useResolvedLocation } from "../_shared/use-resolved-location";
import styles from "../sellers/seller-detail.module.css";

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

/** Read-only display of everything a Buyer Details page shows beyond the
 * header. Editing happens on the separate Buyer Update page. */
export function BuyerProfileView({ buyer }: { buyer: BuyerDetail }) {
  const location = useResolvedLocation(buyer);
  const experience = buyer.experiences ?? [];
  const education = buyer.educations ?? [];

  return (
    <>
      <div className={styles.card}>
        <div className={styles.cardHead}>
          <h2 className={styles.cardTitle}>Profile</h2>
          <p className={styles.cardDesc}>Read-only. Use Edit buyer to change any of this.</p>
        </div>

        <section className={styles.sectionFirst}>
          <h3 className={styles.sectionTitle}>Account</h3>
          <dl className={styles.grid}>
            <Item label="Email">
              {buyer.email}
              {buyer.email && <Verified at={buyer.email_verified_at} />}
            </Item>
            <Item label="Phone">
              {buyer.phone}
              {buyer.phone && <Verified at={buyer.phone_verified_at} />}
            </Item>
            {buyer.description && (
              <Item label="About" wide>
                {buyer.description}
              </Item>
            )}
          </dl>
        </section>

        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Address</h3>
          <dl className={styles.grid}>
            <Item label="Address">{buyer.address_line}</Item>
            <Item label="Location">{location}</Item>
          </dl>
        </section>

        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Skills &amp; interests</h3>
          <dl className={styles.grid}>
            <Item label="Skills" wide>
              <Chips values={buyer.skills ?? []} />
            </Item>
            <Item label="Interests" wide>
              <Chips values={buyer.interests ?? []} />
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

      {buyer.media.length > 0 && (
        <div className={styles.card}>
          <div className={styles.cardHead}>
            <h2 className={styles.cardTitle}>Documents</h2>
            <p className={styles.cardDesc}>
              {buyer.media.length} file{buyer.media.length === 1 ? "" : "s"} uploaded by the buyer.
            </p>
          </div>
          <div className={styles.docGrid}>
            {buyer.media.map((item) => {
              const url = resolveMediaUrl(item.media_url);
              const label = item.media_for.replace(/_/g, " ");
              return (
                <div key={item.id} className={styles.docCard}>
                  <a className={styles.docPreview} href={url ?? undefined} target="_blank" rel="noreferrer">
                    {item.media_type === "image" && url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={url} alt={label} />
                    ) : (
                      item.media_type === "video" ? "VIDEO" : "FILE"
                    )}
                  </a>
                  <div className={styles.docFoot}>
                    <span className={styles.docLabel} style={{ textTransform: "capitalize" }}>
                      {label}
                    </span>
                    <a href={url ?? undefined} target="_blank" rel="noreferrer" className={styles.docLink}>
                      Open ↗
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
