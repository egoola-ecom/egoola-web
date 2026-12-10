import { authFetch } from "./auth";
import { CHAT_API_BASE_URL } from "./env";
import { CHAT_ENDPOINTS } from "./endpoints";
import type { Chat, ChatCursorPage, ChatMessage, ChatMessageFile, SendChatMessageInput } from "./chat-types";

const C = CHAT_ENDPOINTS.seller;

// egoola-chat-service's /seller/chats/* — a separate service from
// egoola-server (CHAT_API_BASE_URL, not API_BASE_URL), same access token
// reused. No `initiate` here: a seller never cold-opens a new room against
// a buyer in v1, only replies into one a buyer already started.
function call<T>(path: string, init?: RequestInit) {
  return authFetch<T>("seller", `${CHAT_API_BASE_URL}${path}`, init);
}

/** `GET /seller/chats` — this seller's inbox, cursor-paginated. `before` is
 * a chat `_id` from a previous page's `next`, not a URL. */
export function listMyChats(before?: string) {
  return call<ChatCursorPage<Chat>>(`${C.chats}${before ? `?before=${before}` : ""}`);
}

export function getMyUnreadCount() {
  return call<{ count: number }>(C.unreadCount);
}

export function listMyChatMessages(roomId: string, before?: string) {
  return call<ChatCursorPage<ChatMessage>>(`${C.messages(roomId)}${before ? `?before=${before}` : ""}`);
}

export function sendMyChatMessage(roomId: string, input: SendChatMessageInput) {
  return call<ChatMessage>(C.messages(roomId), { method: "POST", body: JSON.stringify(input) });
}

/** `POST /seller/chats/:roomId/attachments` — multipart upload, returns
 * `{url, mimetype, size}` to send back as `SendChatMessageInput.file` via
 * `sendMyChatMessage`. */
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
