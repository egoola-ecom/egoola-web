"use client";

import { useState } from "react";
import management from "@/app/(admin)/admin/(protected)/management.module.css";
import { Review, ReviewReply, listSellerReviews, replyToReview } from "@/lib/seller-review-api";
import { useCursorList } from "@/lib/use-cursor-list";
import { useDebounced } from "@/lib/use-debounced";
import { useListingFailure } from "../listings/listing-status";

function ReplyRow({ reply }: { reply: ReviewReply }) {
  return (
    <div style={{ marginLeft: "1.5rem", marginTop: "0.5rem" }}>
      <strong>{reply.creator_type === "admin" ? "Egoola (admin)" : "You"}</strong>
      <span className={management.secondaryText}> replied — {new Date(reply.created_at).toLocaleString()}</span>
      <p className="mb-0">{reply.content}</p>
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

  return (
    <div className={management.tableWrap} style={{ padding: "1rem", marginBottom: "0.75rem" }} data-testid="seller-review-row">
      <div className={management.primaryText}>{review.listing_title}</div>
      <div className={management.secondaryText}>
        {review.reviewer_name} — {new Date(review.created_at).toLocaleString()}
      </div>
      <p className="mt-2 mb-0">{review.content}</p>

      {replies.map((reply) => (
        <ReplyRow key={reply.id} reply={reply} />
      ))}

      {!replying ? (
        <button type="button" className={management.actionButton} onClick={() => setReplying(true)}>
          Reply
        </button>
      ) : (
        <div className="mt-2">
          <textarea
            className={management.textarea}
            rows={2}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write a reply…"
          />
          {error && <p className={management.fieldError}>{error}</p>}
          <div className={management.formActions}>
            <button type="button" className={management.cancelButton} onClick={() => setReplying(false)} disabled={busy}>
              Cancel
            </button>
            <button
              type="button"
              className={management.submitButton}
              disabled={busy || content.trim().length === 0}
              onClick={() => void submit()}
            >
              {busy ? "Sending…" : "Send reply"}
            </button>
          </div>
        </div>
      )}
    </div>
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
        <p className={management.stateRow}>No reviews yet.</p>
      ) : (
        items.map((review) => <ReviewRow key={review.id} review={review} />)
      )}

      {hasMore && (
        <button type="button" className={management.pageButton} disabled={loadingMore} onClick={loadMore}>
          {loadingMore ? "Loading…" : "Load more"}
        </button>
      )}
    </div>
  );
}
