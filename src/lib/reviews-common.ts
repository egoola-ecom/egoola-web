// Shapes shared by every Review endpoint (public, buyer, seller, admin):
// the server returns the exact same Review/ReviewReply shape to all of
// them, only the write side differs per role (see buyer-reviews-api.ts,
// seller-review-api.ts, admin-reviews-api.ts).

export interface ReviewReply {
  id: number;
  /** Always null for now — reserved for a future reply-to-a-reply. */
  parent: number | null;
  content: string;
  /** Who replied — "seller" (that listing's seller) or "admin". */
  creator_type: "admin" | "seller" | "user" | "system";
  creator_name: string | null;
  created_at: string;
}

export interface Review {
  id: number;
  order: number;
  listing: number;
  listing_title: string;
  listing_catalog_type: "product" | "service";
  reviewer: number;
  reviewer_name: string;
  content: string;
  replies: ReviewReply[];
  created_at: string;
}
