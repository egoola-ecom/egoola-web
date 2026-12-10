"use client";

import { ChatInbox } from "@/components/chat/chat-inbox";
import { sellerChatConfig } from "./seller-chat-config";

export function SellerMessagesClient() {
  return <ChatInbox config={sellerChatConfig} />;
}
