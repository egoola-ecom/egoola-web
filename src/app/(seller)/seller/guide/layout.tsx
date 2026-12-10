"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthError, clearSession } from "@/lib/auth";
import { SellerGuideLang, SellerGuideSummary, listSellerGuides } from "@/lib/seller-guide-api";
import { SellerGuideLangContext } from "./guide-lang-context";
import styles from "./guide.module.css";

const LANG_STORAGE_KEY = "egoola_seller_guide_lang";

function readStoredLang(): SellerGuideLang {
  if (typeof window === "undefined") return "en";
  return window.localStorage.getItem(LANG_STORAGE_KEY) === "bn" ? "bn" : "en";
}

/** Fetches the guide list once and renders it as a left sub-nav next to
 * whichever topic is open, plus the EN/বাংলা toggle every guide page reads
 * from SellerGuideLangContext. The toggle is local to this feature — no
 * app-wide i18n is introduced; the choice is just remembered in
 * localStorage, same spirit as the per-field `_bn` convention already used
 * on listings/gigs. */
export default function SellerGuideLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [guides, setGuides] = useState<SellerGuideSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState<SellerGuideLang>(() => readStoredLang());

  useEffect(() => {
    let cancelled = false;
    listSellerGuides()
      .then((data) => {
        if (!cancelled) setGuides(data);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof AuthError) {
          clearSession("seller");
          router.replace("/login");
          return;
        }
        setError("Couldn't load the guide list.");
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  const activeSlug = pathname.split("/").pop();

  function setAndStoreLang(next: SellerGuideLang) {
    setLang(next);
    window.localStorage.setItem(LANG_STORAGE_KEY, next);
  }

  return (
    <SellerGuideLangContext.Provider value={lang}>
      <div className={styles.wrap}>
        <nav className={styles.subNav} aria-label="Seller guide topics">
          <div className={styles.langToggle} role="group" aria-label="Guide language">
            <button
              type="button"
              className={`${styles.langButton} ${lang === "en" ? styles.langButtonActive : ""}`}
              onClick={() => setAndStoreLang("en")}
            >
              English
            </button>
            <button
              type="button"
              className={`${styles.langButton} ${lang === "bn" ? styles.langButtonActive : ""}`}
              onClick={() => setAndStoreLang("bn")}
            >
              বাংলা
            </button>
          </div>
          {error && <p className={styles.navError}>{error}</p>}
          {(guides ?? []).map((guide) => (
            <Link
              key={guide.slug}
              href={`/seller/guide/${guide.slug}`}
              className={`${styles.navLink} ${activeSlug === guide.slug ? styles.navLinkActive : ""}`}
            >
              {lang === "bn" ? guide.title_bn : guide.title_en}
            </Link>
          ))}
        </nav>
        <div className={styles.content}>{children}</div>
      </div>
    </SellerGuideLangContext.Provider>
  );
}
