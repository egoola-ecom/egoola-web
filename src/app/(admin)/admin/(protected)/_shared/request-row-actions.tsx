"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./request-row-actions.module.css";

/** Row actions of a moderation queue: Review (open the details), Approve (the
 * main action) and a "⋯" menu with the two that need a note (Request changes,
 * Reject). */
export function RequestRowActions({
  busy,
  onReview,
  onApprove,
  onRequestChanges,
  onReject,
}: {
  busy: boolean;
  onReview: () => void;
  onApprove: () => void;
  onRequestChanges: () => void;
  onReject: () => void;
}) {
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pos) return;
    const close = () => setPos(null);
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menu.current?.contains(target) || trigger.current?.contains(target)) return;
      close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [pos]);

  function toggle() {
    if (pos) return setPos(null);
    const rect = trigger.current?.getBoundingClientRect();
    if (!rect) return;
    const menuHeight = 96;
    const below = rect.bottom + 6;
    const top = below + menuHeight > window.innerHeight ? rect.top - menuHeight - 6 : below;
    setPos({ top, right: window.innerWidth - rect.right });
  }

  return (
    <div className={styles.row}>
      <button type="button" className={styles.btn} onClick={onReview}>
        Review
      </button>
      <button type="button" className={`${styles.btn} ${styles.approve}`} disabled={busy} onClick={onApprove}>
        ✓ Approve
      </button>
      <button
        ref={trigger}
        type="button"
        className={`${styles.btn} ${styles.more}`}
        disabled={busy}
        aria-haspopup="menu"
        aria-expanded={pos !== null}
        aria-label="More actions"
        onClick={toggle}
      >
        ⋯
      </button>
      {pos && (
        <div ref={menu} role="menu" className={styles.menu} style={{ top: pos.top, right: pos.right }}>
          <button
            type="button"
            role="menuitem"
            className={styles.item}
            onClick={() => {
              setPos(null);
              onRequestChanges();
            }}
          >
            Request changes
          </button>
          <button
            type="button"
            role="menuitem"
            className={`${styles.item} ${styles.itemDanger}`}
            onClick={() => {
              setPos(null);
              onReject();
            }}
          >
            Reject
          </button>
        </div>
      )}
    </div>
  );
}
