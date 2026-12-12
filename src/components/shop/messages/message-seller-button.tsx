"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getSession } from "@/lib/auth";
import { loginUrlFor } from "@/lib/buyer/login-redirect";
import { MessageSellerModal } from "./message-seller-modal";

/** "Message seller" button for a gig/product/job-bid/seller page — same
 * logged-out gate as `AddToCart` (redirect to login, come straight back
 * here), then opens `MessageSellerModal` to start/reuse the chat. */
export function MessageSellerButton({
  sellerId,
  listingId,
  gigId,
  orderId,
  sellerName,
  className = "btn btn-light border",
  label = "Message seller",
}: {
  sellerId?: number;
  listingId?: number;
  gigId?: number;
  orderId?: number;
  sellerName?: string;
  className?: string;
  label?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  function handleClick() {
    if (!getSession("buyer")) {
      router.push(loginUrlFor(window.location.pathname + window.location.search));
      return;
    }
    setOpen(true);
  }

  return (
    <>
      <button type="button" className={className} onClick={handleClick}>
        <i className="fas fa-envelope" /> {label}
      </button>
      {open && (
        <MessageSellerModal
          sellerId={sellerId}
          listingId={listingId}
          gigId={gigId}
          orderId={orderId}
          sellerName={sellerName}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
