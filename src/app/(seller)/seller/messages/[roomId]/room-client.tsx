"use client";

import { Suspense } from "react";
import { ChatRoom } from "@/components/chat/chat-room";
import { sellerChatConfig } from "../seller-chat-config";

export function SellerChatRoomClient({ roomId }: { roomId: string }) {
  return (
    <Suspense>
      <ChatRoom config={sellerChatConfig} roomId={roomId} />
    </Suspense>
  );
}
