import { authFetch } from "@/lib/auth";
import { CHAT_API_BASE_URL } from "@/lib/env";
import { CHAT_ENDPOINTS } from "../endpoints";
import type { Chat, ChatCursorPage, ChatMessage, ChatMessageFile, SendChatMessageInput } from "../chat-types";

const C = CHAT_ENDPOINTS.buyer;

// egoola-chat-service's /buyer/chats/* — a separate service from
// egoola-server (CHAT_API_BASE_URL, not API_BASE_URL), same access token
// reused. `authFetch` uses an absolute URL exactly as given.
function call<T>(path: string, init?: RequestInit) {
  return authFetch<T>("buyer", `${CHAT_API_BASE_URL}${path}`, init);
}

/** `GET /buyer/chats` — this buyer's inbox, cursor-paginated. `before` is a
 * chat `_id` from a previous page's `next`, not a URL. */
export function listMyChats(before?: string) {
  return call<ChatCursorPage<Chat>>(`${C.chats}${before ? `?before=${before}` : ""}`);
}

export function getMyUnreadCount() {
  return call<{ count: number }>(C.unreadCount);
}

/** `POST /buyer/chats/initiate` — exactly one of `sellerId` or
 * `listingId`/`gigId`/`orderId`, plus the chat's first message. Starts a new
 * chat or reuses the existing one with that seller. */
export function initiateChat(input: {
  sellerId?: number;
  listingId?: number;
  gigId?: number;
  orderId?: number;
  body: string;
}) {
  return call<{ chat: Chat; message: ChatMessage }>(C.initiate, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function listMyChatMessages(roomId: string, before?: string) {
  return call<ChatCursorPage<ChatMessage>>(`${C.messages(roomId)}${before ? `?before=${before}` : ""}`);
}

export function sendMyChatMessage(roomId: string, input: SendChatMessageInput) {
  return call<ChatMessage>(C.messages(roomId), { method: "POST", body: JSON.stringify(input) });
}

/** `POST /buyer/chats/:roomId/attachments` — multipart upload, returns
 * `{url, mimetype, size}` to send back as `SendChatMessageInput.file` via
 * `sendMyChatMessage`. Not JSON: `authFetch` skips the `Content-Type` header
 * for a `FormData` body so the browser sets its own multipart boundary. */
export function uploadMyChatAttachment(roomId: string, file: File) {
  const form = new FormData();
  form.append("file", file);
  return call<ChatMessageFile>(C.attachments(roomId), { method: "POST", body: form });
}

export function markMyChatSeen(roomId: string) {
  return call<{ ok: true }>(C.seen(roomId), { method: "PATCH" });
}

export function archiveMyChat(roomId: string) {
  return call<Chat>(C.archive(roomId), { method: "PATCH" });
}

export function unarchiveMyChat(roomId: string) {
  return call<Chat>(C.unarchive(roomId), { method: "PATCH" });
}
