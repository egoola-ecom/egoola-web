import { apiFetch } from "@/lib/api";
import type { CursorResponse } from "../accounts-api";
import type { Review } from "../reviews-common";
import { ENDPOINTS } from "../endpoints";

export type { Review };

/** GET — a listing's reviews (+ their replies), no login. `target` is
 * either the first page's filters or the server's own `next` link
 * (see useCursorList). */
export function listListingReviews(target: URLSearchParams | string) {
  const path = typeof target === "string" ? target : `${ENDPOINTS.public.reviews}?${target}`;
  return apiFetch<CursorResponse<Review>>(path);
}
