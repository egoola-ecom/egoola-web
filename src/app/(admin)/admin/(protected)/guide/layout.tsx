"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminGuideSummary, listAdminGuides } from "@/lib/admin-guide-api";
import { AuthError, clearSession } from "@/lib/auth";
import styles from "./guide.module.css";

/** Fetches the guide list once and renders it as a left sub-nav next to
 * whichever guide is open, populated from the API instead of a static
 * NAV_ITEMS entry, since the list of guides is backend-owned. This content
 * area sits on the shell's light canvas, not its dark sidebar, so it gets
 * its own (light-themed) nav styling in guide.module.css rather than
 * reusing admin-shell.module.css's sidebar-only nav classes. */
export default function AdminGuideLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [guides, setGuides] = useState<AdminGuideSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listAdminGuides()
      .then((data) => {
        if (!cancelled) setGuides(data);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof AuthError) {
          clearSession("admin");
          router.replace("/admin/login");
          return;
        }
        setError("Couldn't load the guide list.");
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  const activeSlug = pathname.split("/").pop();

  return (
    <div className={styles.wrap}>
      <nav className={styles.subNav} aria-label="Admin guide topics">
        {error && <p className={styles.navError}>{error}</p>}
        {(guides ?? []).map((guide) => (
          <Link
            key={guide.slug}
            href={`/admin/guide/${guide.slug}`}
            className={`${styles.navLink} ${activeSlug === guide.slug ? styles.navLinkActive : ""}`}
          >
            {guide.title}
          </Link>
        ))}
      </nav>
      <div className={styles.content}>{children}</div>
    </div>
  );
}
