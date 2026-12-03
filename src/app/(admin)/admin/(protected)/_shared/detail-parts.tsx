"use client";

import detail from "../sellers/seller-detail.module.css";
import { actorLabel, formatDateTime } from "./buyer-cell";

/** One label/value pair of a read-only details grid. Empty shows a dash. */
export function Item({
  label,
  children,
  wide,
}: {
  label: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const empty = children === "" || children == null;
  return (
    <div className={`${detail.item} ${wide ? detail.gridWide : ""}`}>
      <dt>{label}</dt>
      <dd>{empty ? <span className={detail.muted}>—</span> : children}</dd>
    </div>
  );
}

export interface TimelineRow {
  id: number;
  previous_status: string | null;
  current_status: string;
  reason?: string | null;
  notes?: string | null;
  creator_name: string | null;
  creator_type: string | null;
  created_at: string;
}

/** A vertical status history, newest first, whatever order the server sent. */
export function Timeline({
  rows,
  labels,
  testId,
}: {
  rows: TimelineRow[];
  labels: Record<string, string>;
  testId: string;
}) {
  const sorted = [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id);
  if (sorted.length === 0) return <p className={detail.empty}>No history yet.</p>;
  return (
    <ol className={detail.timeline} data-testid={testId}>
      {sorted.map((row) => (
        <li key={row.id} className={detail.tlItem} data-testid={`${testId}-row`}>
          <div className={detail.tlHead}>
            <span className={detail.tlTitle}>{labels[row.current_status] ?? row.current_status}</span>
            {row.previous_status && (
              <span className={detail.tlMeta}>from {labels[row.previous_status] ?? row.previous_status}</span>
            )}
          </div>
          <div className={detail.tlMeta}>
            {formatDateTime(row.created_at)} · {actorLabel(row.creator_name, row.creator_type)}
          </div>
          {row.reason && <div className={detail.tlNote}>Reason: {row.reason}</div>}
          {row.notes && <div className={detail.tlNote}>Note: {row.notes}</div>}
        </li>
      ))}
    </ol>
  );
}
