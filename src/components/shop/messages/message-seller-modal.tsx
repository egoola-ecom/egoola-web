"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/modal";
import { initiateChat } from "@/lib/buyer/buyer-chat-api";
import { SHOP } from "@/components/shop/shop-links";

/** First-message compose box for a buyer starting a brand-new chat.
 * Exactly one of `sellerId`/`listingId`/`gigId`/`orderId` reaches
 * `initiateChat` — this just forwards whichever context the caller passed
 * (a gig/product page passes both its own id and the seller's; the seller
 * page passes only `sellerId`). On success, navigates straight into the
 * new (or reused) chat room. */
export function MessageSellerModal({
  sellerId,
  listingId,
  gigId,
  orderId,
  sellerName,
  onClose,
}: {
  sellerId?: number;
  listingId?: number;
  gigId?: number;
  orderId?: number;
  sellerName?: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);
    try {
      const { chat } = await initiateChat({ sellerId, listingId, gigId, orderId, body: text });
      router.push(SHOP.messageRoom(chat.roomId));
    } catch {
      setError("Couldn't send your message. Please try again.");
      setSending(false);
    }
  }

  return (
    <Modal title={sellerName ? `Message ${sellerName}` : "Message seller"} onClose={onClose}>
      <textarea
        className="form-control"
        rows={4}
        placeholder="Write your message…"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        disabled={sending}
        autoFocus
      />
      {error && (
        <p className="text-danger small mt-2 mb-0" role="alert">
          {error}
        </p>
      )}
      <div className="d-flex justify-content-end mt-3">
        <button type="button" className="btn btn-light border mr-2" disabled={sending} onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn-success" disabled={sending || !body.trim()} onClick={() => void send()}>
          {sending ? "Sending…" : "Send"}
        </button>
      </div>
    </Modal>
  );
}
