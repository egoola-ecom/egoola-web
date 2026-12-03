import type { BidTier } from "@/lib/admin-bids-api";
import detail from "@/app/(admin)/admin/(protected)/sellers/seller-detail.module.css";
import { formatAmount } from "@/app/(admin)/admin/(protected)/catalog/listings/listing-utils";
import { tierText } from "@/app/(admin)/admin/(protected)/jobs/job-utils";

/** The price options of a bid, with the hired one marked. */
export function BidTierTable({ tiers, hiredId }: { tiers: BidTier[]; hiredId: number | null }) {
  return (
    <div className={detail.tableWrap}>
      <table className={detail.table}>
        <thead>
          <tr>
            <th>Price</th>
            <th>Duration</th>
            <th>Total</th>
            <th>Note</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {tiers.map((tier) => (
            <tr key={tier.id}>
              <td>{tierText(tier.price, tier.price_type)}</td>
              <td>{tier.price_type === "fixed" ? "—" : tier.duration}</td>
              <td style={{ fontWeight: 700 }}>{formatAmount(tier.total_price)}</td>
              <td>{tier.description ?? <span className={detail.muted}>—</span>}</td>
              <td>{hiredId === tier.id && <span className={`${detail.badge} ${detail.bGreen}`}>Hired</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
