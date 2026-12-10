"use client";

import { Suspense } from "react";
import { ChatRoom } from "@/components/chat/chat-room";
import { buyerChatConfig } from "./buyer-chat-config";

export function ChatRoomScreen({ roomId }: { roomId: string }) {
  return (
    <Suspense>
      <ChatRoom config={buyerChatConfig} roomId={roomId} />
    </Suspense>
  );
}
