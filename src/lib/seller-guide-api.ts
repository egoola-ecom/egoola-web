import { authFetch } from "./auth";
import { ENDPOINTS } from "./endpoints";

// ---------------------------------------------------------------------------
// Seller Guide: bilingual (English/Bangla), step-by-step "how this feature
// works" content, shown under the seller panel's Guide nav. Every text field
// is an `_en`/`_bn` pair (see egoola-server's apps.seller_guide.content for
// the authored content) — this client just picks one per the seller's own
// language toggle (see guide/layout.tsx).
//   GET /seller/guides/        -> list (nav)
//   GET /seller/guides/:slug/  -> detail (sections/blocks)
// ---------------------------------------------------------------------------

export type SellerGuideLang = "en" | "bn";

export interface SellerGuideSummary {
  slug: string;
  icon: string;
  order: number;
  title_en: string;
  title_bn: string;
  summary_en: string;
  summary_bn: string;
}

export interface SellerGuideStepsBlock {
  type: "steps";
  title_en: string;
  title_bn: string;
  steps_en: string[];
  steps_bn: string[];
}

export interface SellerGuidePointsBlock {
  type: "points";
  title_en: string;
  title_bn: string;
  items_en: string[];
  items_bn: string[];
}

export interface SellerGuideWordsBlock {
  type: "words";
  title_en: string;
  title_bn: string;
  items_en: { term: string; means: string }[];
  items_bn: { term: string; means: string }[];
}

export interface SellerGuideFaqBlock {
  type: "faq";
  items_en: { q: string; a: string }[];
  items_bn: { q: string; a: string }[];
}

export interface SellerGuideNoteBlock {
  type: "note";
  tone: "info" | "warn";
  text_en: string;
  text_bn: string;
}

export type SellerGuideBlock =
  | SellerGuideStepsBlock
  | SellerGuidePointsBlock
  | SellerGuideWordsBlock
  | SellerGuideFaqBlock
  | SellerGuideNoteBlock;

export interface SellerGuideSection {
  id: string;
  title_en: string;
  title_bn: string;
  intro_en: string;
  intro_bn: string;
  blocks: SellerGuideBlock[];
}

export interface SellerGuideDetail extends SellerGuideSummary {
  sections: SellerGuideSection[];
}

export const listSellerGuides = () =>
  authFetch<SellerGuideSummary[]>("seller", ENDPOINTS.seller.guide.list);

export const getSellerGuide = (slug: string) =>
  authFetch<SellerGuideDetail>("seller", ENDPOINTS.seller.guide.detail(slug));
