"use client";

import { SettlementListClient } from "../_shared/settlement";

export function CommissionWithdrawalsClient() {
  return <SettlementListClient kind="withdrawal" />;
}
