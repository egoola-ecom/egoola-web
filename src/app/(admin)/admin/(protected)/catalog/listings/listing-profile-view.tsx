"use client";

import { useEffect, useState } from "react";
import { getBuyer, getSeller } from "@/lib/accounts-api";
import { getCategoryParentChain } from "@/lib/category-api";
import { MediaPreview } from "@/components/media-preview";
import { resolveMediaUrl } from "@/lib/env";
import { ListingCore, ListingDetail } from "@/lib/listing-api";
import { listAllMeasurements } from "@/lib/measurement-api";
import { useResolvedLocation } from "../../_shared/use-resolved-location";
import {
  PriceDisplay,
  formatAmount,
  formatDateTime,
  listingTypeLabel,
  POSTED_BY_ROLE_OPTIONS,
} from "./listing-utils";
import { discountStatus } from "./sku-model";
import styles from "../../management.module.css";
import detail from "../../sellers/seller-detail.module.css";

/** Names for the ids a listing carries — category chain, measurement unit
 * and owner — fetched once per listing. Each stays null until it resolves. */
function useListingNames(listing: ListingDetail) {
  const [category, setCategory] = useState<string | null>(null);
  const [measurement, setMeasurement] = useState<string | null>(null);
  const [owner, setOwner] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getCategoryParentChain([listing.category])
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
  }, [listing.category]);

  useEffect(() => {
    if (listing.measurement == null) return;
    let cancelled = false;
    listAllMeasurements()
      .then((all) => {
        const found = all.find((m) => m.id === listing.measurement);
        if (!cancelled && found) setMeasurement(`${found.name} (${found.symbol})`);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [listing.measurement]);

  useEffect(() => {
    const request =
      listing.seller != null
        ? getSeller(listing.seller)
        : listing.buyer != null
          ? getBuyer(listing.buyer)
          : null;
    if (!request) return;
    let cancelled = false;
    request
      .then((person) => {
        if (!cancelled) setOwner(person.name);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [listing.seller, listing.buyer]);

  return { category, measurement, owner };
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

/** What a price tier covers: the whole listing, or one of its SKUs. */
export function tierScope(listing: ListingCore, skuId: number | null | undefined): string {
  if (skuId == null) return "Whole listing";
  const sku = listing.skus.find((item) => item.id === skuId);
  if (!sku) return `SKU #${skuId}`;
  const options = sku.variants.map((v) => `${v.attribute_name}: ${v.attribute_value_name}`).join(" · ");
  return [sku.sku, options].filter(Boolean).join(" — ") || `SKU #${skuId}`;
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

/** Every SKU of the listing — inactive ones stay listed (greyed), since a SKU
 * is only ever hidden, never deleted. */
export function SkuTable({ listing }: { listing: ListingCore }) {
  const [now] = useState(() => Date.now());
  if (listing.skus.length === 0) {
    return <p className={styles.stateRow}>This listing has no SKUs.</p>;
  }
  const skus = [...listing.skus].sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.id - b.id);
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Option</th>
            <th>Code</th>
            <th>Price</th>
            <th>Discount window</th>
            <th>Stock</th>
            <th>Active</th>
          </tr>
        </thead>
        <tbody>
          {skus.map((sku) => {
            const status = discountStatus(sku, now);
            return (
              <tr key={sku.id} className={sku.is_active ? undefined : styles.skuRowInactive}>
                <td className={styles.primaryText}>
                  {sku.variants.length === 0
                    ? "Default"
                    : sku.variants.map((v) => `${v.attribute_name}: ${v.attribute_value_name}`).join(" · ")}
                </td>
                <td className={styles.codeText}>{sku.sku || "—"}</td>
                <td>
                  <PriceDisplay
                    price={sku.price}
                    discountedPrice={sku.effective_price}
                    currency={listing.currency}
                  />
                </td>
                <td className={styles.secondaryText}>
                  {status === "none" ? (
                    DISCOUNT_TEXT.none
                  ) : (
                    <>
                      <div>
                        {formatAmount(sku.discounted_price, listing.currency)} ·{" "}
                        <span className={status === "active" ? styles.primaryText : undefined}>
                          {DISCOUNT_TEXT[status]}
                        </span>
                      </div>
                      <div>{windowText(sku.discount_start_date, sku.discount_end_date)}</div>
                    </>
                  )}
                </td>
                <td>
                  {sku.stock_qty == null ? (
                    <span className={styles.secondaryText}>Not tracked</span>
                  ) : (
                    sku.stock_qty
                  )}
                </td>
                <td>
                  <span className={`${styles.badge} ${sku.is_active ? styles.badgeGreen : styles.badgeGray}`}>
                    {sku.is_active ? "Active" : "Inactive"}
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

/** Read-only display of everything a Listing Details page shows beyond the
 * header and moderation: overview, pricing + tiers, product/service fields,
 * location and media. Editing happens on the separate Listing Update page. */
export function ListingProfileView({ listing }: { listing: ListingDetail }) {
  const names = useListingNames(listing);
  const location = useResolvedLocation(listing);

  const ownerText =
    listing.seller != null
      ? `Seller · ${names.owner ?? `#${listing.seller}`}`
      : listing.buyer != null
        ? `Buyer · ${names.owner ?? `#${listing.buyer}`}`
        : "No owner (admin listing)";

  const hasAttributes =
    listing.attributes != null &&
    (typeof listing.attributes !== "object" || Object.keys(listing.attributes).length > 0);

  return (
    <>
      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Overview</h2>
          <p className={detail.cardDesc}>Who owns this product and what it is.</p>
        </div>
        <dl className={detail.grid}>
          <Item label="Listing format">{listingTypeLabel(listing.listing_type)}</Item>
          <Item label="Owner">{ownerText}</Item>
          <Item label="Posted as">
            {POSTED_BY_ROLE_OPTIONS.find((opt) => opt.value === listing.posted_by_role)?.label}
          </Item>
          <Item label="Category" wide>
            {names.category ?? `#${listing.category}`}
          </Item>
          <Item label="Brand">{listing.brand_name}</Item>
          <Item label="Model">{listing.model}</Item>
          <Item label="Origin">{listing.origin}</Item>
          <Item label="Warranty">{listing.warranty}</Item>
          {listing.origin_bn && <Item label="Origin (Bangla)">{listing.origin_bn}</Item>}
          {listing.warranty_bn && <Item label="Warranty (Bangla)">{listing.warranty_bn}</Item>}
        </dl>

        <div className={detail.section}>
          <h3 className={detail.sectionTitle}>Content</h3>
          <dl className={detail.grid}>
            {listing.title_bn && (
              <Item label="Title (Bangla)" wide>
                {listing.title_bn}
              </Item>
            )}
            <Item label="Description" wide>
              <span style={{ whiteSpace: "pre-line", fontWeight: 400 }}>{listing.description}</span>
            </Item>
            {listing.description_bn && (
              <Item label="Description (Bangla)" wide>
                <span style={{ whiteSpace: "pre-line", fontWeight: 400 }}>{listing.description_bn}</span>
              </Item>
            )}
          </dl>
        </div>

        <div className={detail.section}>
          <h3 className={detail.sectionTitle}>Record</h3>
          <dl className={detail.grid}>
            <Item label="Slug">{listing.slug}</Item>
            <Item label="Created">{formatDateTime(listing.created_at)}</Item>
            <Item label="Last updated">{formatDateTime(listing.updated_at)}</Item>
            <Item label="Sent for review">
              {listing.requested_at ? formatDateTime(listing.requested_at) : "Admin listing, not reviewed"}
            </Item>
          </dl>
        </div>
      </div>

      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Pricing &amp; stock</h2>
          <p className={detail.cardDesc}>Prices, SKUs and quantity discounts.</p>
        </div>
        <dl className={detail.grid}>
          <Item label="Starting price (cheapest active SKU)">
            <PriceDisplay
              price={listing.price}
              discountedPrice={listing.discounted_price}
              currency={listing.currency}
            />
          </Item>
          <Item label="Currency">{listing.currency}</Item>
        </dl>

        <div className={detail.section}>
          <h3 className={detail.sectionTitle}>SKUs</h3>
          <SkuTable listing={listing} />
        </div>

        {listing.price_tiers.length > 0 && (
          <div className={detail.section}>
            <h3 className={detail.sectionTitle}>Price tiers</h3>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Quantity</th>
                    <th>Price</th>
                    <th>Applies to</th>
                  </tr>
                </thead>
                <tbody>
                  {listing.price_tiers.map((tier) => (
                    <tr key={tier.id}>
                      <td className={styles.codeText}>
                        {tier.min_qty}
                        {tier.max_qty != null ? ` – ${tier.max_qty}` : "+"}
                      </td>
                      <td>
                        <PriceDisplay
                          price={tier.price}
                          discountedPrice={tier.discounted_price}
                          currency={listing.currency}
                        />
                      </td>
                      <td className={styles.secondaryText}>{tierScope(listing, tier.listing_sku)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Product details</h2>
          <p className={detail.cardDesc}>Ordering rules, condition and attributes.</p>
        </div>
        <dl className={detail.grid}>
          <Item label="Minimum order quantity">{listing.min_order_qty}</Item>
          <Item label="Measurement unit">
            {listing.measurement == null ? "" : (names.measurement ?? `#${listing.measurement}`)}
          </Item>
          <Item label="Condition note" wide>
            {listing.condition_note}
          </Item>
          {listing.condition_note_bn && (
            <Item label="Condition note (Bangla)" wide>
              {listing.condition_note_bn}
            </Item>
          )}
        </dl>
        {hasAttributes && (
          <div className={detail.section}>
            <h3 className={detail.sectionTitle}>Attributes</h3>
            <pre className={styles.preBlock}>{JSON.stringify(listing.attributes, null, 2)}</pre>
          </div>
        )}
      </div>

      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Location &amp; media</h2>
          <p className={detail.cardDesc}>Where it is and the files attached to it.</p>
        </div>
        <dl className={detail.grid}>
          <Item label="Location" wide>
            {location}
          </Item>
        </dl>
        <div className={detail.section}>
          <h3 className={detail.sectionTitle}>Media</h3>
          {listing.media.length === 0 ? (
            <p className={detail.empty}>No media uploaded.</p>
          ) : (
            <div className={detail.docGrid}>
              {listing.media.map((media) => {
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
