"use client";

import { useEffect, useState } from "react";
import detail from "@/app/(admin)/admin/(protected)/sellers/seller-detail.module.css";
import { Item } from "@/app/(admin)/admin/(protected)/_shared/detail-parts";
import { formatDateTime } from "@/app/(admin)/admin/(protected)/catalog/listings/listing-utils";
import { PackagesTable } from "@/app/(admin)/admin/(protected)/gigs/gig-profile-view";
import { MediaPreview } from "@/components/media-preview";
import { resolveMediaUrl } from "@/lib/env";
import { GeographyOption, publicGeographyLoaders } from "@/lib/geography-api";
import { SellerGigDetail } from "@/lib/seller-gig-api";
import { SellerLookupCategory, listSellerCategories } from "@/lib/seller-listing-api";

function firstName(options: GeographyOption[], id: number | null): string | null {
  return id == null ? null : (options.find((o) => o.id === id)?.name ?? null);
}

/** Names for the ids a gig carries (category chain, place), through the
 * seller's own read-only lookups and the public geography lists. */
function useGigNames(gig: SellerGigDetail) {
  const [categories, setCategories] = useState<SellerLookupCategory[]>([]);
  const [place, setPlace] = useState("");

  useEffect(() => {
    listSellerCategories("service")
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const names: (string | null)[] = [];
      try {
        const countries = await publicGeographyLoaders.countries();
        names.push(firstName(countries.results, gig.country));
        if (gig.country != null) {
          const states = await publicGeographyLoaders.states(gig.country);
          names.push(firstName(states.results, gig.state));
          if (gig.state != null) {
            const cities = await publicGeographyLoaders.cities(gig.state);
            names.push(firstName(cities.results, gig.city));
            if (gig.city != null) {
              const thanas = await publicGeographyLoaders.thanas(gig.city);
              names.push(firstName(thanas.results, gig.thana));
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
  }, [gig.country, gig.state, gig.city, gig.thana]);

  const category = (() => {
    const byId = new Map(categories.map((c) => [c.id, c]));
    const trail: string[] = [];
    let current = byId.get(gig.category);
    while (current) {
      trail.unshift(current.name_bn ? `${current.name} (${current.name_bn})` : current.name);
      current = current.parent != null ? byId.get(current.parent) : undefined;
    }
    return trail.length > 0 ? trail.join(" › ") : null;
  })();

  return { category, place };
}

const prose = { whiteSpace: "pre-line", fontWeight: 400 } as const;

/** Read-only details of one of the seller's gigs. */
export function SellerGigView({ gig }: { gig: SellerGigDetail }) {
  const names = useGigNames(gig);

  return (
    <>
      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Overview</h2>
          <p className={detail.cardDesc}>What the service is and how buyers find it.</p>
        </div>
        <dl className={detail.grid}>
          <Item label="Category" wide>
            {names.category ?? `#${gig.category}`}
          </Item>
          <Item label="Title in Bangla" wide>
            {gig.title_bn}
          </Item>
          <Item label="Description" wide>
            <span style={prose}>{gig.description}</span>
          </Item>
          {gig.description_bn && (
            <Item label="Description in Bangla" wide>
              <span style={prose}>{gig.description_bn}</span>
            </Item>
          )}
          <Item label="Created">{formatDateTime(gig.created_at)}</Item>
          <Item label="Last updated">{formatDateTime(gig.updated_at)}</Item>
        </dl>
      </div>

      <div className={detail.card}>
        <div className={detail.cardHead}>
          <h2 className={detail.cardTitle}>Packages</h2>
          <p className={detail.cardDesc}>
            The buyer picks how many hours, days, weeks or months when ordering. A hidden package
            is not sold; edit the gig to show it again.
          </p>
        </div>
        <PackagesTable gig={gig} />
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
            {gig.package_includes ? <span style={prose}>{gig.package_includes}</span> : ""}
          </Item>
          {gig.package_includes_bn && (
            <Item label="Package includes in Bangla" wide>
              <span style={prose}>{gig.package_includes_bn}</span>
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
            {names.place}
          </Item>
        </dl>
        <div className={detail.section}>
          <h3 className={detail.sectionTitle}>Gallery</h3>
          {gig.media.length === 0 ? (
            <p className={detail.empty}>No pictures or files yet.</p>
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
