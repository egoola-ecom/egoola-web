import * as buyerChatApi from "@/lib/buyer/buyer-chat-api";
import type { ChatRoleConfig } from "@/components/chat/chat-api-adapter";

export const buyerChatConfig: ChatRoleConfig = {
  actorType: "buyer",
  api: buyerChatApi,
  inboxHref: "/buyer/messages",
  roomHref: (roomId) => `/buyer/messages/${roomId}`,
};
