"use client";

import { SellerGuideBlock } from "@/lib/seller-guide-api";
import { useSellerGuideLang } from "./guide-lang-context";
import styles from "./guide.module.css";

export function GuideBlockView({ block }: { block: SellerGuideBlock }) {
  const lang = useSellerGuideLang();
  const bn = lang === "bn";

  switch (block.type) {
    case "steps":
      return (
        <div className={styles.block}>
          <h3 className={styles.blockTitle}>{bn ? block.title_bn : block.title_en}</h3>
          <ol className={styles.steps}>
            {(bn ? block.steps_bn : block.steps_en).map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </div>
      );
    case "points":
      return (
        <div className={styles.block}>
          <h3 className={styles.blockTitle}>{bn ? block.title_bn : block.title_en}</h3>
          <ul className={styles.points}>
            {(bn ? block.items_bn : block.items_en).map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </div>
      );
    case "words":
      return (
        <div className={styles.block}>
          <h3 className={styles.blockTitle}>{bn ? block.title_bn : block.title_en}</h3>
          <dl className={styles.words}>
            {(bn ? block.items_bn : block.items_en).map((item, i) => (
              <div key={i} className={styles.wordRow}>
                <dt>{item.term}</dt>
                <dd>{item.means}</dd>
              </div>
            ))}
          </dl>
        </div>
      );
    case "faq":
      return (
        <div className={styles.block}>
          {(bn ? block.items_bn : block.items_en).map((item, i) => (
            <details key={i} className={styles.faqItem}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      );
    case "note":
      return (
        <div className={`${styles.note} ${block.tone === "warn" ? styles.noteWarn : styles.noteInfo}`}>
          {bn ? block.text_bn : block.text_en}
        </div>
      );
  }
}
