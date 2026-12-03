"use client";

import { useState } from "react";
import Link from "next/link";
import management from "@/app/(admin)/admin/(protected)/management.module.css";
import r from "@/app/(admin)/admin/(protected)/reviews/reviews.module.css";
import { Review, ReviewReply, listSellerReviews, replyToReview } from "@/lib/seller-review-api";
import { useCursorList } from "@/lib/use-cursor-list";
import { useDebounced } from "@/lib/use-debounced";
import { useListingFailure } from "../listings/listing-status";

function ReplyRow({ reply }: { reply: ReviewReply }) {
  const isAdmin = reply.creator_type === "admin";
  return (
    <div className={r.reply}>
      <div className={r.replyHead}>
        <span className={r.replyName}>{isAdmin ? "Egoola" : "You"}</span>
        <span className={`${r.role} ${isAdmin ? r.roleAdmin : ""}`}>{isAdmin ? "Admin" : "Seller"}</span>
        <span className={r.when}>{new Date(reply.created_at).toLocaleString()}</span>
      </div>
      <p className={r.replyText}>{reply.content}</p>
    </div>
  );
}

/** One review and its replies. Keeps its own copy of `replies` so a new
 * reply shows up immediately without needing the whole list refetched. */
function ReviewRow({ review }: { review: Review }) {
  const [replies, setReplies] = useState<ReviewReply[]>(review.replies);
  const [replying, setReplying] = useState(false);
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const reply = await replyToReview(review.id, content.trim());
      setReplies((current) => [...current, reply]);
      setReplying(false);
      setContent("");
    } catch {
      setError("Couldn't send your reply. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const isGig = review.listing_catalog_type === "service";
  const listingHref = isGig ? `/seller/gigs/${review.listing}` : `/seller/listings/${review.listing}`;
  const initial = review.reviewer_name.trim().charAt(0).toUpperCase() || "?";
  const answered = replies.some((reply) => reply.creator_type !== "admin");

  return (
    <article className={r.card} data-testid="seller-review-row">
      <div className={r.head}>
        <span className={r.avatar}>{initial}</span>
        <div className={r.who}>
          <div className={r.name}>{review.reviewer_name}</div>
          <div className={r.when}>
            {new Date(review.created_at).toLocaleString()} · Order #{review.order}
          </div>
        </div>
        <div className={r.tags}>
          <span className={`${r.tag} ${isGig ? r.tagGig : r.tagProduct}`}>{isGig ? "Gig" : "Product"}</span>
          <span className={`${r.tag} ${answered ? r.tagReplied : r.tagWaiting}`}>
            {answered ? "You replied" : "Needs your reply"}
          </span>
        </div>
      </div>

      <Link href={listingHref} className={r.listing}>
        {review.listing_title} →
      </Link>
      <div className={r.quote}>{review.content}</div>

      {replies.length > 0 && (
        <div className={r.thread}>
          {replies.map((reply) => (
            <ReplyRow key={reply.id} reply={reply} />
          ))}
        </div>
      )}

      <div className={r.footer}>
        {!replying ? (
          <button type="button" className={r.btn} onClick={() => setReplying(true)}>
            Reply
          </button>
        ) : (
          <div className={r.compose}>
            <textarea
              className={management.textarea}
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write a reply…"
              autoFocus
            />
            {error && <p className={management.fieldError}>{error}</p>}
            <div className={r.composeActions}>
              <button type="button" className={r.btn} onClick={() => setReplying(false)} disabled={busy}>
                Cancel
              </button>
              <button
                type="button"
                className={`${r.btn} ${r.btnPrimary}`}
                disabled={busy || content.trim().length === 0}
                onClick={() => void submit()}
              >
                {busy ? "Sending…" : "Send reply"}
              </button>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

/** Every review left on my own listings, newest first — reply to one from
 * here or from the product/gig detail page's own review list. */
export function SellerReviewsClient() {
  const [searchText, setSearchText] = useState("");
  const [catalogType, setCatalogType] = useState("");
  const [hasReply, setHasReply] = useState("");
  const search = useDebounced(searchText.trim(), 300);
  const onFailure = useListingFailure();

  const { items, loading, loadingMore, error, hasMore, loadMore } = useCursorList<Review>(
    listSellerReviews,
    search,
    { catalog_type: catalogType, has_reply: hasReply },
    20,
    onFailure,
  );

  return (
    <div>
      <div className={management.pageHeading}>
        <div>
          <h1 className={management.title}>Reviews</h1>
          <p className={management.subtitle}>Every review left on your own products and gigs.</p>
        </div>
      </div>

      <div className={management.toolbar}>
        <div className={management.toolbarLeft}>
          <input
            className={management.searchInput}
            type="search"
            placeholder="Search by listing or buyer name"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
          <select
            className={management.filterSelect}
            aria-label="Filter by listing type"
            value={catalogType}
            onChange={(event) => setCatalogType(event.target.value)}
          >
            <option value="">All types</option>
            <option value="product">Product</option>
            <option value="service">Gig</option>
          </select>
          <select
            className={management.filterSelect}
            aria-label="Filter by reply status"
            value={hasReply}
            onChange={(event) => setHasReply(event.target.value)}
          >
            <option value="">Replied or not</option>
            <option value="true">Replied</option>
            <option value="false">Not replied</option>
          </select>
        </div>
      </div>

      {error && <p className={management.errorBanner}>{error}</p>}

      {loading ? (
        <p className={management.stateRow}>Loading…</p>
      ) : items.length === 0 ? (
        <div className={r.empty}>No reviews yet. They show up here once a buyer reviews one of your orders.</div>
      ) : (
        <>
          <p className={r.count}>
            Showing {items.length} review{items.length === 1 ? "" : "s"}
            {hasMore ? " so far" : ""}, newest first.
          </p>
          <div className={r.list}>
            {items.map((review) => (
              <ReviewRow key={review.id} review={review} />
            ))}
          </div>
        </>
      )}

      {hasMore && (
        <div className={r.more}>
          <button type="button" className={r.btn} disabled={loadingMore} onClick={loadMore}>
            {loadingMore ? "Loading…" : "Load more reviews"}
          </button>
        </div>
      )}
    </div>
  );
}
