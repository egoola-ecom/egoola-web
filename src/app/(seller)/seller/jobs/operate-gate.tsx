"use client";

import Link from "next/link";
import shell from "../../seller-shell.module.css";
import { useSeller } from "../seller-context";

/** Jobs, bids and orders are only for a seller who can operate (verified AND active).
 * Every other seller gets a locked page that says why — the two switches are
 * never mixed up: `inactive` on its own does not mean "not approved". */
export function OperateGate({
  children,
  name = "Jobs",
}: Readonly<{ children: React.ReactNode; name?: string }>) {
  const { me } = useSeller();
  if (me.can_operate) return <>{children}</>;

  const lower = name.toLowerCase();
  let title = `${name} are locked`;
  let text = `Your application is under review. ${name} open once an admin approves it.`;
  if (me.verification_status === "rejected") {
    title = `${name} are locked: your application was rejected`;
    text = `Fix your profile and documents, then send your application again. ${name} open once an admin approves it.`;
  } else if (me.verification_status === "verified") {
    title = `${name} are locked: your account is paused`;
    text = `An admin has to make your account active again before you can use ${lower}.`;
  }

  return (
    <div className={shell.lockedWrap}>
      <div className={shell.lockedCard}>
        <span className={shell.lockedIcon} aria-hidden="true">
          🔒
        </span>
        <h1 className={shell.pageTitle}>{title}</h1>
        <p className={shell.pageText}>{text}</p>
        <Link href="/seller/profile" className={shell.lockedLink}>
          Go to my profile
        </Link>
      </div>
    </div>
  );
}
