"use client";

import { useEffect, useMemo, useState } from "react";
import management from "@/app/(admin)/admin/(protected)/management.module.css";
import { Item } from "@/app/(admin)/admin/(protected)/_shared/detail-parts";
import detail from "@/app/(admin)/admin/(protected)/sellers/seller-detail.module.css";
import {
  PriceDisplay,
  formatDateTime,
  listingTypeLabel,
} from "@/app/(admin)/admin/(protected)/catalog/listings/listing-utils";
import {
  SkuTable,
  tierScope,
} from "@/app/(admin)/admin/(protected)/catalog/listings/listing-profile-view";
import { MediaPreview } from "@/components/media-preview";
import { resolveMediaUrl } from "@/lib/env";
import { GeographyOption, publicGeographyLoaders } from "@/lib/geography-api";
import {
  SellerListingDetail,
  SellerLookupCategory,
  SellerLookupMeasurement,
  listSellerCategories,
  listSellerMeasurements,
} from "@/lib/seller-listing-api";
import { describeStatusLog } from "./listing-status";

function firstName(options: GeographyOption[], id: number | null): string | null {
  return id == null ? null : (options.find((o) => o.id === id)?.name ?? null);
}

/** Names for the ids a listing carries (category chain, unit, place), through
 * the seller's own read-only lookups and the public geography lists. */
function useListingNames(listing: SellerListingDetail) {
  const [categories, setCategories] = useState<SellerLookupCategory[]>([]);
  const [measurements, setMeasurements] = useState<SellerLookupMeasurement[]>([]);
  const [place, setPlace] = useState<string>("");

  useEffect(() => {
    listSellerCategories("product")
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    if (listing.measurement == null) return;
    listSellerMeasurements()
      .then(setMeasurements)
      .catch(() => setMeasurements([]));
  }, [listing.measurement]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const names: (string | null)[] = [];
      try {
        const countries = await publicGeographyLoaders.countries();
        names.push(firstName(countries.results, listing.country));
        if (listing.country != null) {
          const states = await publicGeographyLoaders.states(listing.country);
          names.push(firstName(states.results, listing.state));
          if (listing.state != null) {
            const cities = await publicGeographyLoaders.cities(listing.state);
            names.push(firstName(cities.results, listing.city));
            if (listing.city != null) {
              const thanas = await publicGeographyLoaders.thanas(listing.city);
              names.push(firstName(thanas.results, listing.thana));
            }
          }
        }
      } catch {
        // A place that cannot be named is simply left out.
      }
      if (!cancelled) setPlace(names.filter(Boolean).join(" › "));
    })();
    return () => {
      cancelled = true;
    };
  }, [listing.country, listing.state, listing.city, listing.thana]);

  const category = useMemo(() => {
    const byId = new Map(categories.map((c) => [c.id, c]));
    const trail: string[] = [];
    let current = byId.get(listing.category);
    while (current) {
      trail.unshift(current.name_bn ? `${current.name} (${current.name_bn})` : current.name);
      current = current.parent != null ? byId.get(current.parent) : undefined;
    }
    return trail.length > 0 ? trail.join(" › ") : null;
  }, [categories, listing.category]);

  const measurement = useMemo(() => {
    const found = measurements.find((m) => m.id === listing.measurement);
    return found ? `${found.name} (${found.symbol})` : null;
  }, [measurements, listing.measurement]);

  return { category, measurement, place };
}

/** The status history as a timeline, newest first, in the seller's words. The
 * server tells the seller who did it only as "you" or "an admin". */
export function StatusTimeline({
  listing,
}: {
  listing: Pick<SellerListingDetail, "status_change_logs">;
}) {
  const logs = [...listing.status_change_logs].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
  const oldestId = logs.length > 0 ? logs[logs.length - 1].id : null;
  return (
    <div className={detail.card}>
      <div className={detail.cardHead}>
        <h2 className={detail.cardTitle}>History</h2>
        <p className={detail.cardDesc}>Every status change, newest first.</p>
      </div>
      {logs.length === 0 ? (
        <p className={detail.empty}>No history yet.</p>
      ) : (
        <ol className={detail.timeline}>
          {logs.map((log) => (
            <li key={log.id} className={detail.tlItem}>
              <div className={detail.tlHead}>
                <span className={detail.tlTitle}>{describeStatusLog(log, log.id === oldestId)}</span>
              </div>
              <div className={detail.tlMeta}>{formatDateTime(log.created_at)}</div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

const pre = { whiteSpace: "pre-line", fontWeight: 400 } as const;

/** Read-only details of one of the seller's listings. */
export function SellerListingView({ listing }: { listing: SellerListingDetail }) {
  const names = useListingNames(listing);
  const hasAttributes =
    listing.attributes != null &&
    typeof listing.attributes === "object" &&
    Object.keys(listing.attributes).length > 0;

  return (
    <>
      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Overview</h2>
          <p className={detail.cardDesc}>What this product is.</p>
        </div>
        <dl className={detail.grid}>
          <Item label="Format">{listingTypeLabel(listing.listing_type)}</Item>
          <Item label="Brand">{listing.brand_name}</Item>
          <Item label="Category" wide>
            {names.category ?? `#${listing.category}`}
          </Item>
          {listing.title_bn && (
            <Item label="Title in Bangla" wide>
              {listing.title_bn}
            </Item>
          )}
          <Item label="Description" wide>
            <span style={pre}>{listing.description}</span>
          </Item>
          {listing.description_bn && (
            <Item label="Description in Bangla" wide>
              <span style={pre}>{listing.description_bn}</span>
            </Item>
          )}
          <Item label="Created">{formatDateTime(listing.created_at)}</Item>
          <Item label="Last updated">{formatDateTime(listing.updated_at)}</Item>
        </dl>
      </div>

      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Pricing &amp; stock</h2>
          <p className={detail.cardDesc}>Options, prices and quantity discounts.</p>
        </div>
        <dl className={detail.grid}>
          <Item label="From price (cheapest active option)">
            <PriceDisplay
              price={listing.price}
              discountedPrice={listing.discounted_price}
              currency={listing.currency}
            />
          </Item>
          <Item label="Currency">{listing.currency}</Item>
        </dl>

        <div className={detail.section}>
          <h3 className={detail.sectionTitle}>Options and prices</h3>
          <SkuTable listing={listing} />
        </div>

        {listing.price_tiers.length > 0 && (
          <div className={detail.section}>
            <h3 className={detail.sectionTitle}>Price tiers</h3>
            <div className={management.tableWrap}>
              <table className={management.table}>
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
                      <td className={management.codeText}>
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
                      <td className={management.secondaryText}>{tierScope(listing, tier.listing_sku)}</td>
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
          <p className={detail.cardDesc}>Ordering rules, condition and specifications.</p>
        </div>
        <dl className={detail.grid}>
          <Item label="Model">{listing.model}</Item>
          <Item label="Origin">{listing.origin}</Item>
          <Item label="Origin in Bangla">{listing.origin_bn}</Item>
          <Item label="Warranty">{listing.warranty}</Item>
          <Item label="Warranty in Bangla">{listing.warranty_bn}</Item>
          <Item label="Minimum order quantity">{listing.min_order_qty}</Item>
          <Item label="Measurement unit">{names.measurement}</Item>
          {(listing.condition_note || listing.condition_note_bn) && (
            <>
              <Item label="Condition note" wide>
                {listing.condition_note}
              </Item>
              <Item label="Condition note in Bangla" wide>
                {listing.condition_note_bn}
              </Item>
            </>
          )}
        </dl>
        {hasAttributes && (
          <div className={detail.section}>
            <h3 className={detail.sectionTitle}>Specifications</h3>
            <dl className={detail.grid}>
              {Object.entries(listing.attributes as Record<string, unknown>).map(([name, value]) => (
                <Item key={name} label={name}>
                  {String(value ?? "")}
                </Item>
              ))}
            </dl>
          </div>
        )}
      </div>

      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Place &amp; pictures</h2>
          <p className={detail.cardDesc}>Where it is, and the files buyers can open.</p>
        </div>
        <dl className={detail.grid}>
          <Item label="Location" wide>
            {names.place}
          </Item>
        </dl>
        {listing.media.length === 0 ? (
          <p className={detail.empty}>No pictures or files yet.</p>
        ) : (
          <div className={management.mediaGrid} style={{ marginTop: "0.9rem" }}>
            {listing.media.map((media) => {
              const url = resolveMediaUrl(media.media_url);
              return (
                <div key={media.id} className={management.mediaTile}>
                  <MediaPreview type={media.media_type} url={url} />
                  <a href={url ?? undefined} target="_blank" rel="noreferrer" className={management.mediaLink}>
                    Open
                  </a>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
