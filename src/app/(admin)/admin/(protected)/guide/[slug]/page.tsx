"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ApiError } from "@/lib/api";
import { AdminGuideDetail, getAdminGuide } from "@/lib/admin-guide-api";
import { AuthError, clearSession } from "@/lib/auth";
import styles from "../guide.module.css";

export default function AdminGuideDetailPage() {
  const router = useRouter();
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const [guide, setGuide] = useState<AdminGuideDetail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    // Reset for the new slug before its fetch resolves — not syncing from
    // props, so the usual "don't setState in an effect" advice doesn't fit.
    /* eslint-disable react-hooks/set-state-in-effect */
    setLoading(true);
    setNotFound(false);
    setError(null);
    /* eslint-enable react-hooks/set-state-in-effect */
    getAdminGuide(slug)
      .then((data) => {
        if (!cancelled) setGuide(data);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof AuthError) {
          clearSession("admin");
          router.replace("/admin/login");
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
      <h1 className={styles.title}>{guide.title}</h1>
      <div className={styles.prose}>
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{guide.content}</ReactMarkdown>
      </div>
    </article>
  );
}
