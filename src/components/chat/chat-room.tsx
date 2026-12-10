"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthError, clearSession, getSession } from "@/lib/auth";
import { chatErrorDetail, chatMessageTypeForMime, type ChatMessage } from "@/lib/chat-types";
import { connectChatSocket, type ChatSocket } from "@/lib/chat-socket";
import type { ChatRoleConfig } from "./chat-api-adapter";
import styles from "./chat.module.css";

function timeText(value: string) {
  return new Date(value).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

/** One chat room — history over REST (first page + "load older"), new
 * messages pushed live over a socket.io connection to egoola-chat-service.
 * Works for either role unmodified, same as `ChatInbox`. */
export function ChatRoom({ config, roomId }: { config: ChatRoleConfig; roomId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const myId = getSession(config.actorType)?.id;

  const [otherName] = useState<string | null>(searchParams.get("name"));
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [olderCursor, setOlderCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<ChatSocket | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function fail(err: unknown, fallback: string) {
    if (err instanceof AuthError) {
      clearSession(config.actorType);
      router.replace("/login");
      return;
    }
    setError(chatErrorDetail(err) ?? fallback);
  }

  // History (newest page first, reversed for display) + mark seen.
  useEffect(() => {
    let cancelled = false;
    config.api
      .listMyChatMessages(roomId)
      .then((page) => {
        if (cancelled) return;
        const ordered = [...page.items].reverse();
        setMessages(ordered);
        setOlderCursor(page.next);
      })
      .catch((err) => !cancelled && fail(err, "Couldn't load this conversation."))
      .finally(() => !cancelled && setLoading(false));
    config.api.markMyChatSeen(roomId).catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  // Live socket: join the room, receive new messages/seen receipts.
  useEffect(() => {
    const socket = connectChatSocket(config.actorType);
    socketRef.current = socket;
    socket.emit("room:join", { roomId });

    socket.on("chat:message", (message) => {
      setMessages((current) => (current.some((m) => m._id === message._id) ? current : [...current, message]));
      if (message.senderId !== myId) config.api.markMyChatSeen(roomId).catch(() => undefined);
    });

    socket.on("auth:expired", () => {
      clearSession(config.actorType);
      router.replace("/login");
    });

    return () => {
      socket.emit("room:leave", { roomId });
      socket.disconnect();
      socketRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  function loadOlder() {
    if (!olderCursor || loadingOlder) return;
    setLoadingOlder(true);
    config.api
      .listMyChatMessages(roomId, olderCursor)
      .then((page) => {
        setMessages((current) => [...[...page.items].reverse(), ...current]);
        setOlderCursor(page.next);
      })
      .catch((err) => fail(err, "Couldn't load older messages."))
      .finally(() => setLoadingOlder(false));
  }

  // Same per-kind caps as egoola-chat-service's UploadService — checked
  // client-side only to fail fast with a clear message; the service itself
  // is still the real enforcement.
  function maxBytesFor(mimetype: string): number {
    if (mimetype.startsWith("image/")) return 2 * 1024 * 1024;
    if (mimetype.startsWith("video/")) return 10 * 1024 * 1024;
    return 30 * 1024 * 1024;
  }

  async function sendAttachment(file: File) {
    if (sending || uploading) return;
    const maxBytes = maxBytesFor(file.type);
    if (file.size > maxBytes) {
      setError(`${file.name}: must be ${maxBytes / (1024 * 1024)} MB or smaller.`);
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const uploaded = await config.api.uploadMyChatAttachment(roomId, file);
      const type = chatMessageTypeForMime(uploaded.mimetype);
      const socket = socketRef.current;
      if (socket?.connected) {
        socket.emit("chat:message", { roomId, type, file: uploaded });
      } else {
        const message = await config.api.sendMyChatMessage(roomId, { type, file: uploaded });
        setMessages((current) => [...current, message]);
      }
    } catch (err) {
      fail(err, "Couldn't send that file.");
    } finally {
      setUploading(false);
    }
  }

  async function send() {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    try {
      const socket = socketRef.current;
      if (socket?.connected) {
        socket.emit("chat:message", { roomId, type: "text", body });
      } else {
        const message = await config.api.sendMyChatMessage(roomId, { type: "text", body });
        setMessages((current) => [...current, message]);
      }
      setDraft("");
    } catch (err) {
      fail(err, "Couldn't send that message.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.room}>
        <div className={styles.roomHeader}>
          <Link href={config.inboxHref} className={styles.backLink} aria-label="Back to messages">
            ←
          </Link>
          <span className={styles.roomTitle}>{otherName ?? "Conversation"}</span>
        </div>

        {error && <p className={styles.errorBanner}>{error}</p>}

        <div className={styles.messages}>
          {loading ? (
            <p className={styles.stateRow}>Loading…</p>
          ) : (
            <>
              {olderCursor && (
                <div className={styles.loadOlder}>
                  <button type="button" className={styles.loadMoreButton} disabled={loadingOlder} onClick={loadOlder}>
                    {loadingOlder ? "Loading…" : "Load older messages"}
                  </button>
                </div>
              )}
              {messages.map((message) => {
                const own = message.senderId === myId;
                return (
                  <div key={message._id} className={`${styles.bubbleRow} ${own ? styles.own : ""}`}>
                    <div className={styles.bubbleGroup}>
                      <div className={styles.bubble}>
                        {message.type === "text" ? (
                          message.body
                        ) : message.type === "image" && message.file ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={message.file.url} alt="Attachment" className={styles.bubbleImage} />
                        ) : message.file ? (
                          <a href={message.file.url} target="_blank" rel="noopener noreferrer" className={styles.bubbleFileLink}>
                            📎 {message.type}
                          </a>
                        ) : (
                          ""
                        )}
                      </div>
                      <div className={styles.bubbleMeta}>{timeText(message.createdAt)}</div>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </>
          )}
        </div>

        <div className={styles.composer}>
          <input
            ref={fileInputRef}
            type="file"
            className={styles.hiddenFileInput}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) sendAttachment(file);
            }}
          />
          <button
            type="button"
            className={styles.attachButton}
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            aria-label="Attach a file"
          >
            {uploading ? "…" : "📎"}
          </button>
          <input
            className={styles.composerInput}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Type a message…"
            disabled={sending}
          />
          <button type="button" className={styles.sendButton} onClick={send} disabled={sending || !draft.trim()}>
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
