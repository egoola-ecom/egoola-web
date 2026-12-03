import { authFetch } from "./auth";
import type { CursorResponse, PaginatedResponse } from "./accounts-api";
import { ENDPOINTS } from "./endpoints";

// ---------------------------------------------------------------------------
// Commission/wallet — platform-wide and per-seller rates (product/gig/job),
// each seller's running wallet (what they owe the platform for COD orders,
// what the platform owes them for gateway orders), the commission-event
// ledger, and the two admin actions against it: a Withdrawal (platform hands
// money to a seller) and a CommissionPayment (a seller hands commission to
// the platform). Both actions take one or more commission-event ids — only
// ones that are `earned` and past their return-protection window
// (`selectable=true` on the events list) can be included, and each can be
// included exactly once.
// ---------------------------------------------------------------------------

export type RateType = "percentage" | "fixed";
export type CatalogType = "product" | "service" | "job";
export type SettlementKind = "settled" | "paid_out";
export type CommissionEventStatus = "earned" | "included";

export interface PlatformSetting {
  id: number;
  product_commission_type: RateType;
  product_commission_rate: string;
  product_commission_cap: string | null;
  gig_commission_type: RateType;
  gig_commission_rate: string;
  gig_commission_cap: string | null;
  job_commission_type: RateType;
  job_commission_rate: string;
  job_commission_cap: string | null;
  return_window_days: number;
  updated_at: string;
}

export interface PlatformRateChange {
  catalog_type: CatalogType;
  rate_type: RateType;
  rate_value: string;
  cap_amount?: string | null;
  note?: string;
}

export interface SellerCommissionRate {
  id: number;
  seller: number;
  seller_name: string;
  catalog_type: CatalogType;
  rate_type: RateType;
  rate_value: string;
  cap_amount: string | null;
  updated_at: string;
}

export interface CommissionRateHistoryRow {
  id: number;
  scope: "platform" | "seller";
  seller: number | null;
  seller_name: string | null;
  catalog_type: CatalogType;
  prev_rate_type: RateType | null;
  prev_rate_value: string | null;
  prev_cap_amount: string | null;
  new_rate_type: RateType;
  new_rate_value: string;
  new_cap_amount: string | null;
  note: string | null;
  creator_name: string | null;
  created_at: string;
}

export interface SellerWallet {
  id: number;
  seller: number;
  seller_name: string;
  seller_phone: string;
  total_earning: string;
  total_returned: string;
  total_platform_commission: string;
  due_to_platform: string;
  platform_due: string;
  total_settled_to_platform: string;
  total_paid_out_by_platform: string;
  last_settled_at: string | null;
  last_paid_out_at: string | null;
  updated_at: string;
}

export interface CommissionEvent {
  id: number;
  seller: number;
  seller_name: string;
  order: number | null;
  order_number: number | null;
  catalog_type: CatalogType;
  payment_type: "cod" | "online";
  event_type: "earned" | "returned";
  settlement_kind: SettlementKind;
  order_payable: string;
  rate_type: RateType;
  rate_value: string;
  cap_amount: string | null;
  commission_amount: string;
  seller_net_amount: string | null;
  eligible_at: string;
  status: CommissionEventStatus;
  created_at: string;
}

export interface Withdrawal {
  id: number;
  seller: number;
  seller_name: string;
  amount: string;
  notes: string | null;
  meta_data: Record<string, unknown> | null;
  attachment_path: string | null;
  attachment_url: string | null;
  commission_event_ids: number[];
  creator_name: string | null;
  created_at: string;
}

export interface CommissionPayment {
  id: number;
  seller: number;
  seller_name: string;
  amount: string;
  notes: string | null;
  meta_data: Record<string, unknown> | null;
  attachment_path: string | null;
  attachment_url: string | null;
  commission_event_ids: number[];
  creator_name: string | null;
  created_at: string;
}

const C = ENDPOINTS.admin.commission;

export function getPlatformSettings() {
  return authFetch<PlatformSetting>("admin", C.settings);
}

export function changePlatformRates(changes: PlatformRateChange[], returnWindowDays?: number) {
  return authFetch<PlatformSetting>("admin", C.settings, {
    method: "PATCH",
    body: JSON.stringify({ changes, ...(returnWindowDays != null ? { return_window_days: returnWindowDays } : {}) }),
  });
}

export function listSellerRates(sellerId: number) {
  return authFetch<PaginatedResponse<SellerCommissionRate>>("admin", `${C.rates.list}?seller=${sellerId}`);
}

export function setSellerRate(input: {
  seller: number;
  catalog_type: CatalogType;
  rate_type: RateType;
  rate_value: string;
  cap_amount?: string | null;
  note?: string;
}) {
  return authFetch<SellerCommissionRate>("admin", C.rates.list, { method: "POST", body: JSON.stringify(input) });
}

export function listRateHistory(target: URLSearchParams | string) {
  const path = typeof target === "string" ? target : `${C.rateHistory}?${target}`;
  return authFetch<CursorResponse<CommissionRateHistoryRow>>("admin", path);
}

export function listWallets(target: URLSearchParams | string) {
  const path = typeof target === "string" ? target : `${C.wallets.list}?${target}`;
  return authFetch<CursorResponse<SellerWallet>>("admin", path);
}

export function getWallet(sellerId: number) {
  return authFetch<SellerWallet>("admin", C.wallets.detail(sellerId));
}

export function listCommissionEvents(target: URLSearchParams | string) {
  const path = typeof target === "string" ? target : `${C.events.list}?${target}`;
  return authFetch<CursorResponse<CommissionEvent>>("admin", path);
}

export function createWithdrawal(input: {
  seller: number;
  commission_events: number[];
  notes?: string;
  meta_data?: Record<string, unknown>;
}) {
  return authFetch<Withdrawal>("admin", C.withdrawals.create, { method: "POST", body: JSON.stringify(input) });
}

export function listWithdrawals(target: URLSearchParams | string) {
  const path = typeof target === "string" ? target : `${C.withdrawals.list}?${target}`;
  return authFetch<CursorResponse<Withdrawal>>("admin", path);
}

export function createCommissionPayment(input: {
  seller: number;
  commission_events: number[];
  notes?: string;
  meta_data?: Record<string, unknown>;
}) {
  return authFetch<CommissionPayment>("admin", C.commissionPayments.create, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function listCommissionPayments(target: URLSearchParams | string) {
  const path = typeof target === "string" ? target : `${C.commissionPayments.list}?${target}`;
  return authFetch<CursorResponse<CommissionPayment>>("admin", path);
}

/** `GET /commission/withdrawals/{id}/` */
export function getWithdrawal(id: number) {
  return authFetch<Withdrawal>("admin", C.withdrawals.detail(id));
}

/** `GET /commission/commission-payments/{id}/` */
export function getCommissionPayment(id: number) {
  return authFetch<CommissionPayment>("admin", C.commissionPayments.detail(id));
}

/** `GET /commission/events/{id}/` */
export function getCommissionEvent(id: number) {
  return authFetch<CommissionEvent>("admin", C.events.detail(id));
}

export type PayoutRequestStatus = "pending" | "approved" | "rejected";

export interface PayoutRequest {
  id: number;
  seller: number;
  seller_name: string;
  amount: string;
  notes: string | null;
  attachment_path: string | null;
  attachment_url: string | null;
  status: PayoutRequestStatus;
  decision_note: string | null;
  withdrawal: number | null;
  creator_name: string | null;
  created_at: string;
  updated_at: string;
}

export function listPayoutRequests(target: URLSearchParams | string) {
  const path = typeof target === "string" ? target : `${C.payoutRequests.list}?${target}`;
  return authFetch<CursorResponse<PayoutRequest>>("admin", path);
}

export function approvePayoutRequest(id: number, commissionEvents: number[], notes?: string) {
  return authFetch<PayoutRequest>("admin", C.payoutRequests.approve(id), {
    method: "POST",
    body: JSON.stringify({ commission_events: commissionEvents, ...(notes ? { notes } : {}) }),
  });
}

export function rejectPayoutRequest(id: number, decisionNote?: string) {
  return authFetch<PayoutRequest>("admin", C.payoutRequests.reject(id), {
    method: "POST",
    body: JSON.stringify(decisionNote ? { decision_note: decisionNote } : {}),
  });
}
