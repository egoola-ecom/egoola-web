"use client";

import { useEffect, useMemo, useState } from "react";
import detail from "@/app/(admin)/admin/(protected)/sellers/seller-detail.module.css";
import { GeographyFields } from "@/app/(admin)/admin/(protected)/_shared/geography-fields";
import { PRICE_TYPE_OPTIONS } from "@/app/(admin)/admin/(protected)/gigs/gig-utils";
import { publicGeographyLoaders } from "@/lib/geography-api";
import { SellerJobCard, listBoardJobs } from "@/lib/seller-job-api";
import { SellerLookupCategory, listSellerCategories } from "@/lib/seller-listing-api";
import { useCursorList } from "@/lib/use-cursor-list";
import { useDebounced } from "@/lib/use-debounced";
import { useGeographySelection } from "@/lib/use-geography-selection";
import { useListingFailure } from "../listings/listing-status";
import { JobTable } from "./job-card";
import { LoadMore } from "./load-more";
import styles from "./jobs.module.css";

/** The job board: every job open for bids, newest first, narrowed by the
 * filters. Cursor paged ("Load more"). */
export function JobBoardClient() {
  const fail = useListingFailure();
  const geo = useGeographySelection({}, publicGeographyLoaders);

  const [category, setCategory] = useState("");
  const [priceType, setPriceType] = useState("");
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");
  const [deliveryMax, setDeliveryMax] = useState("");
  const [urgent, setUrgent] = useState(false);
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");
  const [requestedFrom, setRequestedFrom] = useState("");
  const [requestedTo, setRequestedTo] = useState("");
  const [more, setMore] = useState(false);
  const [categories, setCategories] = useState<SellerLookupCategory[]>([]);

  useEffect(() => {
    listSellerCategories("service")
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  // Typed numbers wait a moment so each keystroke is not a request.
  const filterKey = useDebounced(
    JSON.stringify({
      category,
      price_type: priceType,
      budget_min: budgetMin.trim(),
      budget_max: budgetMax.trim(),
      delivery_days_max: deliveryMax.trim(),
      urgent: urgent ? "true" : "",
      created_from: createdFrom,
      created_to: createdTo,
      requested_from: requestedFrom,
      requested_to: requestedTo,
      country: geo.countryId != null ? String(geo.countryId) : "",
      state: geo.stateId != null ? String(geo.stateId) : "",
      city: geo.cityId != null ? String(geo.cityId) : "",
      thana: geo.thanaId != null ? String(geo.thanaId) : "",
    }),
    300,
  );
  const filters = useMemo(() => JSON.parse(filterKey) as Record<string, string>, [filterKey]);

  const { items, loading, loadingMore, error, hasMore, loadMore } = useCursorList<SellerJobCard>(
    listBoardJobs,
    "",
    filters,
    20,
    fail,
  );

  const anyFilter = Object.values(filters).some(Boolean);

  function clear() {
    setCategory("");
    setPriceType("");
    setBudgetMin("");
    setBudgetMax("");
    setDeliveryMax("");
    setUrgent(false);
    setCreatedFrom("");
    setCreatedTo("");
    setRequestedFrom("");
    setRequestedTo("");
    geo.selectCountry(null);
  }

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <h1 className={styles.title}>Job board</h1>
        <p className={styles.sub}>
          Jobs buyers have posted and are taking bids on. Open one and place your own price.
        </p>
      </div>

      <div className={styles.filters}>
        <select
          className={styles.control}
          aria-label="Filter by category"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
        <select
          className={styles.control}
          aria-label="Filter by price type"
          value={priceType}
          onChange={(event) => setPriceType(event.target.value)}
        >
          <option value="">All price types</option>
          <option value="fixed">Fixed price</option>
          {PRICE_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <input
          className={styles.control}
          type="number"
          min="0"
          aria-label="Lowest budget"
          placeholder="Budget from ৳"
          value={budgetMin}
          onChange={(event) => setBudgetMin(event.target.value)}
        />
        <input
          className={styles.control}
          type="number"
          min="0"
          aria-label="Highest budget"
          placeholder="Budget to ৳"
          value={budgetMax}
          onChange={(event) => setBudgetMax(event.target.value)}
        />
        <label className={styles.check}>
          <input type="checkbox" checked={urgent} onChange={(event) => setUrgent(event.target.checked)} />
          Urgent only
        </label>
        <button type="button" className={detail.btn} aria-expanded={more} onClick={() => setMore(!more)}>
          {more ? "Fewer filters" : "More filters"}
        </button>
        {anyFilter && (
          <button type="button" className={detail.btn} onClick={clear}>
            Clear filters
          </button>
        )}
      </div>

      {more && (
        <div className={styles.moreCard}>
          <div className={styles.moreGrid}>
            <div>
              <label className={styles.fieldLabel} htmlFor="board-delivery">
                Delivery within (days)
              </label>
              <input
                id="board-delivery"
                type="number"
                min="1"
                value={deliveryMax}
                onChange={(event) => setDeliveryMax(event.target.value)}
              />
            </div>
            {(
              [
                ["Posted from", createdFrom, setCreatedFrom],
                ["Posted to", createdTo, setCreatedTo],
                ["Opened for bids from", requestedFrom, setRequestedFrom],
                ["Opened for bids to", requestedTo, setRequestedTo],
              ] as const
            ).map(([label, value, setValue]) => (
              <div key={label}>
                <label className={styles.fieldLabel}>
                  {label}
                  <input type="date" value={value} onChange={(event) => setValue(event.target.value)} />
                </label>
              </div>
            ))}
            <div className={styles.moreFull}>
              <GeographyFields geo={geo} idPrefix="board-geo" />
            </div>
          </div>
        </div>
      )}

      {error && <p className={detail.error}>{error}</p>}

      <JobTable
        jobs={items}
        loading={loading}
        showStatus={false}
        emptyText={anyFilter ? "No open jobs match these filters." : "No jobs are open for bids right now."}
      />
      <LoadMore shown={items.length} hasMore={hasMore} loadingMore={loadingMore} onLoadMore={loadMore} />
    </div>
  );
}
