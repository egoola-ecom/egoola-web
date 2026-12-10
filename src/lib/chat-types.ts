// Shared shapes for egoola-chat-service (NestJS + MongoDB) — a separate
// service from egoola-server, see CHAT_API_BASE_URL in env.ts. Its cursor
// shape is its own, not Django's {results, next, previous}: {items, next},
// where `next` is a message/chat _id to pass back as `?before=`, not a full
// URL — so this does NOT plug into useCursorList as-is.

export type ChatParticipantRole = "buyer" | "seller";
export type ChatStatus = "active" | "archived" | "blocked";
export type ChatMessageType = "text" | "image" | "file" | "voice" | "video";

export interface ChatContext {
  listingId?: number;
  gigId?: number;
  orderId?: number;
}

export interface Chat {
  _id: string;
  roomId: string;
  buyerId: number;
  sellerId: number;
  buyerName: string;
  sellerName: string;
  context: ChatContext;
  lastMessage?: string;
  lastMessagePreview?: string;
  lastActivity?: string;
  status: ChatStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessageFile {
  url: string;
  mimetype: string;
  size: number;
}

export interface ChatSeenBy {
  userId: number;
  seenAt: string;
}

export interface ChatMessage {
  _id: string;
  roomId: string;
  chat: string;
  buyerId: number;
  sellerId: number;
  senderType: ChatParticipantRole;
  senderId: number;
  type: ChatMessageType;
  body?: string;
  file?: ChatMessageFile;
  seenBy: ChatSeenBy[];
  createdAt: string;
  updatedAt: string;
}

/** egoola-chat-service's own cursor shape — `next` is an id for `?before=`,
 * not a URL (contrast `CursorResponse` in accounts-api.ts). */
export interface ChatCursorPage<T> {
  items: T[];
  next: string | null;
}

export interface SendChatMessageInput {
  type: ChatMessageType;
  body?: string;
  file?: ChatMessageFile;
}

/** Classifies an uploaded file's mimetype into one of the non-text message
 * types — same 3-way split as egoola-chat-service's own size caps
 * (image/video/other), minus "voice" which no client here actually records,
 * so a non-image/video upload is always sent as "file". */
export function chatMessageTypeForMime(mimetype: string): ChatMessageType {
  if (mimetype.startsWith("image/")) return "image";
  if (mimetype.startsWith("video/")) return "video";
  return "file";
}

/** egoola-chat-service is NestJS, not Django — its error body is
 * `{statusCode, message, error}`, `message` a string or (from a DTO
 * validation failure) a string array, not Django's `{detail}`. Use this
 * instead of `apiErrorDetail` (api.ts) for a chat API call's error. */
export function chatErrorDetail(err: unknown): string | null {
  if (!err || typeof err !== "object" || !("body" in err)) return null;
  const body = (err as { body?: unknown }).body;
  if (!body || typeof body !== "object") return null;
  const message = (body as Record<string, unknown>).message;
  if (typeof message === "string") return message;
  if (Array.isArray(message) && typeof message[0] === "string") return message[0];
  return null;
}
