"use client";

import { SettlementListClient } from "../_shared/settlement";

export function CommissionPaymentsClient() {
  return <SettlementListClient kind="payment" />;
}
