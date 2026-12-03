"use client";

import { useState } from "react";
import Link from "next/link";
import { Review, ReviewReply, deleteReview, listReviews, replyToReview } from "@/lib/admin-reviews-api";
import { useCursorList } from "@/lib/use-cursor-list";
import { useDebounced } from "@/lib/use-debounced";
import { Modal } from "@/components/modal";
import { apiErrorDetail } from "@/lib/api";
import styles from "../management.module.css";
import r from "./reviews.module.css";

function ReplyRow({ reply }: { reply: ReviewReply }) {
  const isAdmin = reply.creator_type === "admin";
  return (
    <div className={r.reply}>
      <div className={r.replyHead}>
        <span className={r.replyName}>{isAdmin ? "Admin" : (reply.creator_name ?? "Seller")}</span>
        <span className={`${r.role} ${isAdmin ? r.roleAdmin : ""}`}>{isAdmin ? "Admin" : "Seller"}</span>
        <span className={r.when}>{new Date(reply.created_at).toLocaleString()}</span>
      </div>
      <p className={r.replyText}>{reply.content}</p>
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

  const isGig = review.listing_catalog_type === "service";
  const listingHref = isGig ? `/admin/gigs/${review.listing}` : `/admin/catalog/listings/${review.listing}`;
  const initial = review.reviewer_name.trim().charAt(0).toUpperCase() || "?";

  return (
    <article className={r.card} data-testid="admin-review-row">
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
          <span className={`${r.tag} ${replies.length > 0 ? r.tagReplied : r.tagWaiting}`}>
            {replies.length > 0 ? `Replied (${replies.length})` : "No reply yet"}
          </span>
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
              className={styles.textarea}
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write a reply…"
              autoFocus
            />
            {error && <p className={styles.fieldError}>{error}</p>}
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
        <div className={r.empty}>No reviews found.</div>
      ) : (
        <>
          <p className={r.count}>
            Showing {items.length} review{items.length === 1 ? "" : "s"}
            {hasMore ? " so far" : ""}, newest first.
          </p>
          <div className={r.list}>
            {items.map((review) => (
              <ReviewRow key={review.id} review={review} onDeleteClick={setConfirmDelete} />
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
