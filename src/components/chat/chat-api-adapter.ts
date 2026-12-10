import type { ActorType } from "@/lib/auth";
import type { Chat, ChatCursorPage, ChatMessage, ChatMessageFile, SendChatMessageInput } from "@/lib/chat-types";

/** Buyer and seller chat API clients export the exact same function names
 * (minus `initiate`, which is buyer-only and not needed by the inbox/chat
 * window) — this is that shared shape, so `ChatInbox`/`ChatRoom` work for
 * either role unmodified, imported as `import * as buyerChatApi from
 * "@/lib/buyer/buyer-chat-api"` / `"@/lib/seller-chat-api"` directly. */
export interface ChatApiAdapter {
  listMyChats(before?: string): Promise<ChatCursorPage<Chat>>;
  getMyUnreadCount(): Promise<{ count: number }>;
  listMyChatMessages(roomId: string, before?: string): Promise<ChatCursorPage<ChatMessage>>;
  sendMyChatMessage(roomId: string, input: SendChatMessageInput): Promise<ChatMessage>;
  uploadMyChatAttachment(roomId: string, file: File): Promise<ChatMessageFile>;
  markMyChatSeen(roomId: string): Promise<{ ok: true }>;
  archiveMyChat(roomId: string): Promise<Chat>;
  unarchiveMyChat(roomId: string): Promise<Chat>;
}

export interface ChatRoleConfig {
  actorType: ActorType;
  api: ChatApiAdapter;
  /** `/buyer/messages` or `/seller/messages` — the inbox and where "back" goes. */
  inboxHref: string;
  roomHref: (roomId: string) => string;
}
