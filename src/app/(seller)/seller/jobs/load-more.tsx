import detail from "@/app/(admin)/admin/(protected)/sellers/seller-detail.module.css";
import styles from "./jobs.module.css";

/** The footer of a cursor-paged list: there is no page count, only "more". */
export function LoadMore({
  shown,
  hasMore,
  loadingMore,
  onLoadMore,
}: {
  shown: number;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}) {
  if (!hasMore) return null;
  return (
    <div className={styles.loadMore}>
      <span>{shown} shown</span>
      <button type="button" className={detail.btn} onClick={onLoadMore} disabled={loadingMore}>
        {loadingMore ? "Loading…" : "Load more"}
      </button>
    </div>
  );
}
