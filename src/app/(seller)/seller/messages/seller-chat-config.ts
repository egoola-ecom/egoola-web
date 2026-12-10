import * as sellerChatApi from "@/lib/seller-chat-api";
import type { ChatRoleConfig } from "@/components/chat/chat-api-adapter";

export const sellerChatConfig: ChatRoleConfig = {
  actorType: "seller",
  api: sellerChatApi,
  inboxHref: "/seller/messages",
  roomHref: (roomId) => `/seller/messages/${roomId}`,
};
