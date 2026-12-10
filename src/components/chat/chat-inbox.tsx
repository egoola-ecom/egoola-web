"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthError, clearSession } from "@/lib/auth";
import { chatErrorDetail, type Chat } from "@/lib/chat-types";
import type { ChatRoleConfig } from "./chat-api-adapter";
import styles from "./chat.module.css";

function initial(name: string) {
  return name.trim().charAt(0).toUpperCase() || "?";
}

function timeText(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  const sameDay = date.toDateString() === new Date().toDateString();
  return sameDay
    ? date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
    : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** The inbox — every chat this actor (buyer or seller) is part of, newest
 * activity first. Works for either role unmodified: `config.api` is the
 * matching `buyer-chat-api.ts`/`seller-chat-api.ts` module, same shape. */
export function ChatInbox({ config }: { config: ChatRoleConfig }) {
  const router = useRouter();
  const [items, setItems] = useState<Chat[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    config.api
      .listMyChats()
      .then((page) => {
        if (cancelled) return;
        setItems(page.items);
        setNext(page.next);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof AuthError) {
          clearSession(config.actorType);
          router.replace("/login");
          return;
        }
        setError(chatErrorDetail(err) ?? "Couldn't load your messages. Please try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function loadMore() {
    if (!next || loadingMore) return;
    setLoadingMore(true);
    config.api
      .listMyChats(next)
      .then((page) => {
        setItems((current) => [...current, ...page.items]);
        setNext(page.next);
      })
      .catch((err) => setError(chatErrorDetail(err) ?? "Couldn't load more messages."))
      .finally(() => setLoadingMore(false));
  }

  const otherName = (chat: Chat) => (config.actorType === "buyer" ? chat.sellerName : chat.buyerName);

  return (
    <div className={styles.page}>
      <div className={styles.heading}>
        <div className={styles.title}>Messages</div>
        <div className={styles.subtitle}>Conversations with {config.actorType === "buyer" ? "sellers" : "buyers"}.</div>
      </div>

      {error && <p className={styles.errorBanner}>{error}</p>}

      {loading ? (
        <p className={styles.stateRow}>Loading…</p>
      ) : items.length === 0 ? (
        <p className={styles.stateRow}>No conversations yet.</p>
      ) : (
        <div className={styles.list}>
          {items.map((chat) => (
            <button
              type="button"
              key={chat.roomId}
              className={styles.row}
              onClick={() => router.push(`${config.roomHref(chat.roomId)}?name=${encodeURIComponent(otherName(chat))}`)}
            >
              <span className={styles.avatar}>{initial(otherName(chat))}</span>
              <span className={styles.rowMain}>
                <span className={styles.rowTop}>
                  <span className={styles.rowName}>{otherName(chat)}</span>
                  <span className={styles.rowTime}>{timeText(chat.lastActivity)}</span>
                </span>
                <span className={styles.rowPreview}>{chat.lastMessagePreview || "No messages yet"}</span>
              </span>
            </button>
          ))}
        </div>
      )}

      {next && (
        <div className={styles.loadMore}>
          <button type="button" className={styles.loadMoreButton} disabled={loadingMore} onClick={loadMore}>
            {loadingMore ? "Loading…" : "Load more"}
          </button>
        </div>
      )}
    </div>
  );
}
