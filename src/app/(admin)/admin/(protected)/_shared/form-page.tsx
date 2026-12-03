"use client";

import styles from "./form-page.module.css";

/** Page chrome for the full-page create/edit forms. */
export function FormPage({
  title,
  subtitle,
  backLabel,
  onBack,
  children,
}: {
  title: string;
  subtitle?: React.ReactNode;
  backLabel: string;
  onBack: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.page}>
      <button type="button" className={styles.back} onClick={onBack}>
        ← {backLabel}
      </button>
      <div className={styles.head}>
        <h1 className={styles.title}>{title}</h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

/** One numbered section card of a form page. */
export function FormSection({
  step,
  title,
  description,
  optional,
  children,
}: {
  step: number;
  title: string;
  description?: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <span className={styles.step} aria-hidden="true">
          {step}
        </span>
        <div>
          <h2 className={styles.cardTitle}>{title}</h2>
          {description && <p className={styles.cardDesc}>{description}</p>}
        </div>
        {optional && <span className={styles.optional}>Optional</span>}
      </div>
      {children}
    </section>
  );
}

export { styles as formPageStyles };
