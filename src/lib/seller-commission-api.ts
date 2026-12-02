import { authFetch } from "./auth";
import type { CursorResponse } from "./accounts-api";
import { ENDPOINTS } from "./endpoints";
import type { CatalogType, CommissionEvent, RateType, SellerWallet } from "./admin-commission-api";

// ---------------------------------------------------------------------------
// My wallet — read-only. What I owe the platform (due_to_platform, from COD
// orders) and what the platform owes me (platform_due, from gateway orders),
// my own commission ledger, and the rate that actually applies to me per
// catalog type (my own override if the admin set one, else the platform
// default). An admin is the only one who can create a Withdrawal or
// CommissionPayment against my events.
// ---------------------------------------------------------------------------

export type MyWallet = Omit<SellerWallet, "id" | "seller" | "seller_name" | "seller_phone">;

export interface MyRate {
  catalog_type: CatalogType;
  rate_type: RateType;
  rate_value: string;
  cap_amount: string | null;
  source: "seller" | "platform";
}

const C = ENDPOINTS.seller.commission;

export function getMyWallet() {
  return authFetch<MyWallet>("seller", C.wallet);
}

export function getMyRate() {
  return authFetch<MyRate[]>("seller", C.rate);
}

export function listMyCommissionEvents(target: URLSearchParams | string) {
  const path = typeof target === "string" ? target : `${C.events.list}?${target}`;
  return authFetch<CursorResponse<Omit<CommissionEvent, "seller" | "seller_name">>>("seller", path);
}
