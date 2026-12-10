"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthError, clearSession } from "@/lib/auth";
import { listSellerGuides } from "@/lib/seller-guide-api";
import styles from "./guide.module.css";

/** `/seller/guide` has nothing of its own to show — it redirects to the
 * first topic in nav order, same as clicking the top sub-nav entry. */
export default function SellerGuideIndexPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listSellerGuides()
      .then((guides) => {
        if (cancelled) return;
        if (guides.length > 0) {
          router.replace(`/seller/guide/${guides[0].slug}`);
        } else {
          setError("No guides are available yet.");
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof AuthError) {
          clearSession("seller");
          router.replace("/login");
          return;
        }
        setError("Couldn't load the guide list. Please try again.");
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  return <p className={styles.state}>{error ?? "Loading…"}</p>;
}
