"use client";

import { useEffect, useState } from "react";
import { getSeller } from "@/lib/accounts-api";
import { getCategoryParentChain } from "@/lib/category-api";
import { MediaPreview } from "@/components/media-preview";
import { resolveMediaUrl } from "@/lib/env";
import { GigDetail } from "@/lib/gig-api";
import { useResolvedLocation } from "../_shared/use-resolved-location";
import { formatAmount, formatDateTime } from "../catalog/listings/listing-utils";
import { discountStatus } from "../catalog/listings/sku-model";
import { RateDisplay, priceTypeLabel, rateText } from "./gig-utils";
import styles from "../management.module.css";
import detail from "../sellers/seller-detail.module.css";

/** Names for the ids a gig carries — category chain and owner — fetched once
 * per gig. Each stays null until it resolves. */
function useGigNames(gig: GigDetail) {
  const [category, setCategory] = useState<string | null>(null);
  const [owner, setOwner] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getCategoryParentChain([gig.category])
      .then((chains) => {
        const chain = chains[0];
        if (!cancelled && chain) {
          setCategory([...chain.parents, chain].map((c) => c.name).join(" › "));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [gig.category]);

  useEffect(() => {
    if (gig.seller == null) return;
    let cancelled = false;
    getSeller(gig.seller)
      .then((person) => {
        if (!cancelled) setOwner(person.name);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [gig.seller]);

  return { category, owner };
}

function Item({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  const empty = children === "" || children == null;
  return (
    <div className={`${detail.item} ${wide ? detail.gridWide : ""}`}>
      <dt>{label}</dt>
      <dd>{empty ? <span className={detail.muted}>—</span> : children}</dd>
    </div>
  );
}

const DISCOUNT_TEXT = {
  none: "No discount",
  active: "Live now",
  scheduled: "Not started yet",
  expired: "Ended",
} as const;

function windowText(start: string | null, end: string | null): string {
  if (!start && !end) return "Always";
  return `${start ? formatDateTime(start) : "No start"} → ${end ? formatDateTime(end) : "No end"}`;
}

/** Every package of the gig — hidden ones stay listed (greyed), since a
 * package is only ever hidden, never deleted. */
export function PackagesTable({ gig }: { gig: Pick<GigDetail, "skus" | "currency"> }) {
  const [now] = useState(() => Date.now());
  if (gig.skus.length === 0) {
    return <p className={styles.stateRow}>This gig has no packages.</p>;
  }
  const skus = [...gig.skus].sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.id - b.id);
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Price type</th>
            <th>Code</th>
            <th>Rate</th>
            <th>Rate now</th>
            <th>Discount window</th>
            <th>Description</th>
            <th>Active</th>
          </tr>
        </thead>
        <tbody>
          {skus.map((sku) => {
            const status = discountStatus(sku, now);
            return (
              <tr key={sku.id} className={sku.is_active ? undefined : styles.skuRowInactive}>
                <td className={styles.primaryText}>{priceTypeLabel(sku.price_type)}</td>
                <td className={styles.codeText}>{sku.sku || "—"}</td>
                <td>{rateText(sku.price, sku.price_type, gig.currency)}</td>
                <td>
                  <RateDisplay
                    price={sku.price}
                    discountedPrice={sku.effective_price}
                    priceType={sku.price_type}
                    currency={gig.currency}
                  />
                </td>
                <td className={styles.secondaryText}>
                  {status === "none" ? (
                    DISCOUNT_TEXT.none
                  ) : (
                    <>
                      <div>
                        {formatAmount(sku.discounted_price, gig.currency)} ·{" "}
                        <span className={status === "active" ? styles.primaryText : undefined}>
                          {DISCOUNT_TEXT[status]}
                        </span>
                      </div>
                      <div>{windowText(sku.discount_start_date, sku.discount_end_date)}</div>
                    </>
                  )}
                </td>
                <td className={styles.secondaryText}>
                  {sku.description || sku.description_bn ? (
                    <>
                      {sku.description && <div>{sku.description}</div>}
                      {sku.description_bn && <div lang="bn">{sku.description_bn}</div>}
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td>
                  <span className={`${styles.badge} ${sku.is_active ? styles.badgeGreen : styles.badgeGray}`}>
                    {sku.is_active ? "Active" : "Hidden"}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Read-only display of everything a Gig Details page shows beyond the header,
 * moderation and history: overview, packages, service details, location and
 * gallery. Editing happens on the separate Gig Update page. */
export function GigProfileView({ gig }: { gig: GigDetail }) {
  const names = useGigNames(gig);
  const location = useResolvedLocation(gig);
  const ownerText =
    gig.seller != null ? `Seller · ${names.owner ?? `#${gig.seller}`}` : "No owner (admin gig)";

  return (
    <>
      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Overview</h2>
          <p className={detail.cardDesc}>Who offers this service and what it is.</p>
        </div>
        <dl className={detail.grid}>
          <Item label="Service category" wide>
            {names.category ?? `#${gig.category}`}
          </Item>
          <Item label="Owner">{ownerText}</Item>
          <Item label="Currency">{gig.currency}</Item>
        </dl>

        <div className={detail.section}>
          <h3 className={detail.sectionTitle}>Content</h3>
          <dl className={detail.grid}>
            {gig.title_bn && (
              <Item label="Title (Bangla)" wide>
                {gig.title_bn}
              </Item>
            )}
            <Item label="Description" wide>
              <span style={{ whiteSpace: "pre-line", fontWeight: 400 }}>{gig.description}</span>
            </Item>
            {gig.description_bn && (
              <Item label="Description (Bangla)" wide>
                <span style={{ whiteSpace: "pre-line", fontWeight: 400 }}>{gig.description_bn}</span>
              </Item>
            )}
          </dl>
        </div>

        <div className={detail.section}>
          <h3 className={detail.sectionTitle}>Record</h3>
          <dl className={detail.grid}>
            <Item label="Slug">{gig.slug}</Item>
            <Item label="Created">{formatDateTime(gig.created_at)}</Item>
            <Item label="Last updated">{formatDateTime(gig.updated_at)}</Item>
            <Item label="Sent for review">
              {gig.requested_at ? formatDateTime(gig.requested_at) : "Admin gig, not reviewed"}
            </Item>
          </dl>
        </div>
      </div>

      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Packages &amp; pricing</h2>
          <p className={detail.cardDesc}>What a buyer can order and at what rate.</p>
        </div>
        <dl className={detail.grid}>
          <Item label="Starting rate (cheapest active package)">
            {gig.price != null && gig.discounted_price != null ? (
              <RateDisplay
                price={gig.price}
                discountedPrice={gig.discounted_price}
                priceType={
                  [...gig.skus]
                    .filter((sku) => sku.is_active)
                    .sort((a, b) => Number(a.effective_price) - Number(b.effective_price))[0]
                    ?.price_type ?? null
                }
                currency={gig.currency}
              />
            ) : (
              <span className={detail.muted}>No active package</span>
            )}
          </Item>
        </dl>
        <div className={detail.section}>
          <h3 className={detail.sectionTitle}>Packages</h3>
          <PackagesTable gig={gig} />
        </div>
      </div>

      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Service details</h2>
          <p className={detail.cardDesc}>Delivery time and availability.</p>
        </div>
        <dl className={detail.grid}>
          <Item label="Delivery days">{gig.delivery_days}</Item>
          <Item label="Urgent">
            <span className={`${detail.badge} ${gig.urgent ? detail.bAmber : detail.bGray}`}>
              {gig.urgent ? "Urgent" : "Not urgent"}
            </span>
          </Item>
          <Item label="Available from">{gig.available_from ? formatDateTime(gig.available_from) : ""}</Item>
          <Item label="Available to">{gig.available_to ? formatDateTime(gig.available_to) : ""}</Item>
          <Item label="Package includes" wide>
            {gig.package_includes ? (
              <span style={{ whiteSpace: "pre-line", fontWeight: 400 }}>{gig.package_includes}</span>
            ) : (
              ""
            )}
          </Item>
          {gig.package_includes_bn && (
            <Item label="Package includes (Bangla)" wide>
              <span style={{ whiteSpace: "pre-line", fontWeight: 400 }}>{gig.package_includes_bn}</span>
            </Item>
          )}
        </dl>
      </div>

      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Location &amp; gallery</h2>
          <p className={detail.cardDesc}>Where the service is offered and its pictures.</p>
        </div>
        <dl className={detail.grid}>
          <Item label="Location" wide>
            {location}
          </Item>
        </dl>
        <div className={detail.section}>
          <h3 className={detail.sectionTitle}>Gallery</h3>
          {gig.media.length === 0 ? (
            <p className={detail.empty}>No media uploaded.</p>
          ) : (
            <div className={detail.docGrid}>
              {gig.media.map((media) => {
                const url = resolveMediaUrl(media.media_url);
                return (
                  <div key={media.id} className={detail.docCard}>
                    <a className={detail.docPreview} href={url ?? undefined} target="_blank" rel="noreferrer">
                      <MediaPreview type={media.media_type} url={url} />
                    </a>
                    <div className={detail.docFoot}>
                      <span className={detail.docLabel} style={{ textTransform: "capitalize" }}>
                        {media.media_type}
                      </span>
                      <a href={url ?? undefined} target="_blank" rel="noreferrer" className={detail.docLink}>
                        Open ↗
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
