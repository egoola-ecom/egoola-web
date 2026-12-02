import { authFetch } from "./auth";
import type { CursorResponse } from "./accounts-api";
import type { Review, ReviewReply } from "./reviews-common";
import { ENDPOINTS } from "./endpoints";

export type { Review, ReviewReply };

const REVIEWS = ENDPOINTS.admin.reviews;

/** GET — every review platform-wide, cursor-paginated. `target` is either
 * the first page's filters or the server's own `next` link. */
export function listReviews(target: URLSearchParams | string) {
  const path = typeof target === "string" ? target : `${REVIEWS.list}?${target}`;
  return authFetch<CursorResponse<Review>>("admin", path);
}

/** POST `{content}` — admin reply to any review. */
export function replyToReview(reviewId: number, content: string) {
  return authFetch<ReviewReply>("admin", REVIEWS.replies(reviewId), {
    method: "POST",
    body: JSON.stringify({ content }),
  });
}

/** DELETE — moderation: remove an abusive/fake review. */
export function deleteReview(reviewId: number) {
  return authFetch<void>("admin", REVIEWS.detail(reviewId), { method: "DELETE" });
}
