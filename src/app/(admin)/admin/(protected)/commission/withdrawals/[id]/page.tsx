import { SettlementDetailClient } from "../../_shared/settlement";

export const metadata = { title: "Withdrawal" };

export default async function WithdrawalDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SettlementDetailClient kind="withdrawal" id={Number(id)} />;
}
