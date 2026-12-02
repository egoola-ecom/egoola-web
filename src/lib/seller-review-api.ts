import { authFetch } from "./auth";
import type { CursorResponse } from "./accounts-api";
import type { Review, ReviewReply } from "./reviews-common";
import { ENDPOINTS } from "./endpoints";

export type { Review, ReviewReply };

const REVIEWS = ENDPOINTS.seller.reviews;

/** GET — reviews on my own listings, cursor-paginated. `target` is either
 * the first page's filters or the server's own `next` link. */
export function listSellerReviews(target: URLSearchParams | string) {
  const path = typeof target === "string" ? target : `${REVIEWS.list}?${target}`;
  return authFetch<CursorResponse<Review>>("seller", path);
}

/** POST `{content}` — reply to a review on one of my own listings. */
export function replyToReview(reviewId: number, content: string) {
  return authFetch<ReviewReply>("seller", REVIEWS.replies(reviewId), {
    method: "POST",
    body: JSON.stringify({ content }),
  });
}
