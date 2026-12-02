"use client";

import { useState } from "react";
import { Review, ReviewReply, deleteReview, listReviews, replyToReview } from "@/lib/admin-reviews-api";
import { useCursorList } from "@/lib/use-cursor-list";
import { useDebounced } from "@/lib/use-debounced";
import { Modal } from "@/components/modal";
import { apiErrorDetail } from "@/lib/api";
import styles from "../management.module.css";

function ReplyRow({ reply }: { reply: ReviewReply }) {
  return (
    <div style={{ marginLeft: "1.5rem", marginTop: "0.5rem" }}>
      <strong>{reply.creator_type === "admin" ? "Admin" : reply.creator_name ?? "Seller"}</strong>
      <span className={styles.secondaryText}> replied — {new Date(reply.created_at).toLocaleString()}</span>
      <p className="mb-0">{reply.content}</p>
    </div>
  );
}

function ReviewRow({ review, onDeleteClick }: { review: Review; onDeleteClick: (review: Review) => void }) {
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
    <div className={styles.tableWrap} style={{ padding: "1rem", marginBottom: "0.75rem" }} data-testid="admin-review-row">
      <div className="d-flex justify-content-between align-items-start">
        <div>
          <div className={styles.primaryText}>{review.listing_title}</div>
          <div className={styles.secondaryText}>
            {review.reviewer_name} — {new Date(review.created_at).toLocaleString()}
          </div>
        </div>
        {false && (
          <button
            type="button"
            className={`${styles.actionButton} ${styles.actionButtonDanger}`}
            onClick={() => onDeleteClick(review)}
          >
            Delete
          </button>
        )}
      </div>
      <p className="mt-2 mb-0">{review.content}</p>

      {replies.map((reply) => (
        <ReplyRow key={reply.id} reply={reply} />
      ))}

      {!replying ? (
        <button type="button" className={styles.actionButton} onClick={() => setReplying(true)}>
          Reply
        </button>
      ) : (
        <div className="mt-2">
          <textarea
            className={styles.textarea}
            rows={2}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write a reply…"
          />
          {error && <p className={styles.fieldError}>{error}</p>}
          <div className={styles.formActions}>
            <button type="button" className={styles.cancelButton} onClick={() => setReplying(false)} disabled={busy}>
              Cancel
            </button>
            <button
              type="button"
              className={styles.submitButton}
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

/** Platform-wide reviews, newest first — reply as admin, or delete an
 * abusive/fake one (moderation). */
export function AdminReviewsClient() {
  const [searchText, setSearchText] = useState("");
  const [catalogType, setCatalogType] = useState("");
  const [hasReply, setHasReply] = useState("");
  const search = useDebounced(searchText.trim(), 300);

  const { items, loading, loadingMore, error, hasMore, loadMore, refetch } = useCursorList<Review>(
    listReviews,
    search,
    { catalog_type: catalogType, has_reply: hasReply },
  );

  const [confirmDelete, setConfirmDelete] = useState<Review | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function runDelete() {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await deleteReview(confirmDelete.id);
      setConfirmDelete(null);
      refetch();
    } catch (err) {
      setActionError(apiErrorDetail(err) ?? "Couldn't delete this review. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <div className={styles.pageHeading}>
        <div>
          <h1 className={styles.title}>Reviews</h1>
          <p className={styles.subtitle}>Every review left platform-wide, across every product and gig.</p>
        </div>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.toolbarLeft}>
          <input
            className={styles.searchInput}
            type="search"
            placeholder="Search by listing or buyer name"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
          <select
            className={styles.filterSelect}
            aria-label="Filter by listing type"
            value={catalogType}
            onChange={(event) => setCatalogType(event.target.value)}
          >
            <option value="">All types</option>
            <option value="product">Product</option>
            <option value="service">Gig</option>
          </select>
          <select
            className={styles.filterSelect}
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

      {error && <p className={styles.errorBanner}>{error}</p>}
      {actionError && <p className={styles.errorBanner}>{actionError}</p>}

      {loading ? (
        <p className={styles.stateRow}>Loading…</p>
      ) : items.length === 0 ? (
        <p className={styles.stateRow}>No reviews found.</p>
      ) : (
        items.map((review) => <ReviewRow key={review.id} review={review} onDeleteClick={setConfirmDelete} />)
      )}

      {hasMore && (
        <button type="button" className={styles.pageButton} disabled={loadingMore} onClick={loadMore}>
          {loadingMore ? "Loading…" : "Load more"}
        </button>
      )}

      {confirmDelete && (
        <Modal title="Delete review" onClose={() => !deleting && setConfirmDelete(null)}>
          <p>Delete this review by &quot;{confirmDelete.reviewer_name}&quot;? This cannot be undone.</p>
          <div className={styles.formActions}>
            <button type="button" className={styles.cancelButton} onClick={() => setConfirmDelete(null)} disabled={deleting}>
              Cancel
            </button>
            <button type="button" className={styles.submitButton} onClick={() => void runDelete()} disabled={deleting}>
              {deleting ? "Deleting…" : "Delete"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
