import { authFetch } from "./auth";
import { ENDPOINTS } from "./endpoints";

// ---------------------------------------------------------------------------
// Admin Guide: the "how does this feature work" guides shown under the
// admin panel's Admin Guide nav. Content is egoola-server's own docs/*.md
// files, served read-only (see apps.admin_guide on the backend) — editing
// the markdown there is enough to change what's shown here.
//   GET /admin-guide/        -> list (nav)
//   GET /admin-guide/:slug/  -> detail (content)
// ---------------------------------------------------------------------------

export interface AdminGuideSummary {
  slug: string;
  title: string;
  icon: string;
  order: number;
}

export interface AdminGuideDetail extends AdminGuideSummary {
  /** Raw markdown — render with a markdown component. */
  content: string;
}

export const listAdminGuides = () =>
  authFetch<AdminGuideSummary[]>("admin", ENDPOINTS.admin.guide.list);

export const getAdminGuide = (slug: string) =>
  authFetch<AdminGuideDetail>("admin", ENDPOINTS.admin.guide.detail(slug));
