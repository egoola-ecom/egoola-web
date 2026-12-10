"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import { AuthError, clearSession } from "@/lib/auth";
import { SellerGuideDetail, getSellerGuide } from "@/lib/seller-guide-api";
import { GuideBlockView } from "../guide-blocks";
import { useSellerGuideLang } from "../guide-lang-context";
import styles from "../guide.module.css";

export default function SellerGuideDetailPage() {
  const router = useRouter();
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const lang = useSellerGuideLang();
  const bn = lang === "bn";
  const [guide, setGuide] = useState<SellerGuideDetail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    /* eslint-disable react-hooks/set-state-in-effect */
    setLoading(true);
    setNotFound(false);
    setError(null);
    /* eslint-enable react-hooks/set-state-in-effect */
    getSellerGuide(slug)
      .then((data) => {
        if (!cancelled) setGuide(data);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof AuthError) {
          clearSession("seller");
          router.replace("/login");
          return;
        }
        if (err instanceof ApiError && err.status === 404) {
          setNotFound(true);
          return;
        }
        setError("Couldn't load this guide. Please try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, router]);

  if (loading) return <p className={styles.state}>Loading…</p>;
  if (notFound) return <p className={styles.state}>No guide matches this topic.</p>;
  if (error) return <p className={styles.state}>{error}</p>;
  if (!guide) return null;

  return (
    <article className={styles.article}>
      <h1 className={styles.title}>{bn ? guide.title_bn : guide.title_en}</h1>
      <p className={styles.summary}>{bn ? guide.summary_bn : guide.summary_en}</p>
      {guide.sections.map((section) => (
        <section key={section.id} className={styles.section}>
          <h2 className={styles.sectionTitle}>{bn ? section.title_bn : section.title_en}</h2>
          <p className={styles.sectionIntro}>{bn ? section.intro_bn : section.intro_en}</p>
          {section.blocks.map((block, i) => (
            <GuideBlockView key={i} block={block} />
          ))}
        </section>
      ))}
    </article>
  );
}
