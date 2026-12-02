import { CommissionSellerDetailClient } from "./commission-seller-detail-client";

export const metadata = { title: "Seller Commission" };

export default async function CommissionSellerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CommissionSellerDetailClient sellerId={Number(id)} />;
}
