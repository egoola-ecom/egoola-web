"use client";

import { listListingReviews } from "@/lib/buyer/public-reviews-api";
import type { Review } from "@/lib/reviews-common";
import { useCursorList } from "@/lib/use-cursor-list";

function ReplyRow({ reply }: { reply: Review["replies"][number] }) {
  const label = reply.creator_type === "admin" ? "Egoola" : reply.creator_name ?? "Seller";
  return (
    <div className="ml-4 mt-2 pl-3 border-left">
      <div className="small">
        <strong>{label}</strong>
        <span className="text-muted"> replied</span>
      </div>
      <p className="mb-0 small">{reply.content}</p>
    </div>
  );
}

function ReviewRow({ review }: { review: Review }) {
  return (
    <div className="border-bottom pb-3 mb-3" data-testid="listing-review">
      <div className="small">
        <strong>{review.reviewer_name}</strong>
      </div>
      <p className="mb-0">{review.content}</p>
      {review.replies.map((reply) => (
        <ReplyRow key={reply.id} reply={reply} />
      ))}
    </div>
  );
}

/** A listing's reviews (+ any seller/admin reply), cursor-paginated,
 * no login needed. Shown on both the product and the gig detail page. */
export function ListingReviews({ listingId }: { listingId: number }) {
  const { items, loading, loadingMore, error, hasMore, loadMore } = useCursorList<Review>(
    listListingReviews,
    "",
    { listing: String(listingId) },
  );

  return (
    <div className="bg-white p-3 mt-3" data-testid="listing-reviews">
      <h5>Reviews</h5>
      {error && <p className="text-danger small">{error}</p>}
      {loading ? (
        <p className="text-muted small mb-0">Loading…</p>
      ) : items.length === 0 ? (
        <p className="text-muted small mb-0">No reviews yet.</p>
      ) : (
        items.map((review) => <ReviewRow key={review.id} review={review} />)
      )}
      {hasMore && (
        <button type="button" className="btn btn-sm btn-light border" disabled={loadingMore} onClick={loadMore}>
          {loadingMore ? "Loading…" : "Load more"}
        </button>
      )}
    </div>
  );
}
