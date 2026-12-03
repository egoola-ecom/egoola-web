import { SettlementDetailClient } from "../../_shared/settlement";

export const metadata = { title: "Commission Payment" };

export default async function CommissionPaymentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SettlementDetailClient kind="payment" id={Number(id)} />;
}
