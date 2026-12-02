import { authFetch } from "@/lib/auth";
import type { PageResult } from "./types";
import type { Review } from "../reviews-common";
import { ENDPOINTS } from "../endpoints";

export type { Review };

/** GET `?order=` (optional) — my own reviews, page-based, newest first. */
export function listMyReviews(params: { order?: number; page?: number; page_size?: number } = {}) {
  const q = new URLSearchParams();
  if (params.order) q.set("order", String(params.order));
  if (params.page) q.set("page", String(params.page));
  if (params.page_size) q.set("page_size", String(params.page_size));
  const text = q.toString();
  return authFetch<PageResult<Review>>("buyer", `${ENDPOINTS.buyer.reviews}${text ? `?${text}` : ""}`);
}

/** POST `{order, listing, content}` — write-once: only once that order is
 * delivered/completed, and only once per (order, listing). The server
 * answers a second try, or too-early one, with 400. */
export function createReview(input: { order: number; listing: number; content: string }) {
  return authFetch<Review>("buyer", ENDPOINTS.buyer.reviews, {
    method: "POST",
    body: JSON.stringify(input),
  });
}
