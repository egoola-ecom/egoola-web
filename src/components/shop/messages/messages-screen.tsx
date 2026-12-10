"use client";

import { ChatInbox } from "@/components/chat/chat-inbox";
import { buyerChatConfig } from "./buyer-chat-config";

export function MessagesScreen() {
  return <ChatInbox config={buyerChatConfig} />;
}
