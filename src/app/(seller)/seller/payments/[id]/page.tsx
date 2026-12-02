import { notFound } from "next/navigation";
import { PaymentDetailClient } from "./payment-detail-client";

export const metadata = { title: "Payment" };

export default async function SellerPaymentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id) || Number(id) < 1) notFound();
  return <PaymentDetailClient id={Number(id)} />;
}
