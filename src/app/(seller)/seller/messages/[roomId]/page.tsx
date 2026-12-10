import { SellerChatRoomClient } from "./room-client";

export const metadata = { title: "Messages" };

export default async function SellerChatRoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await params;
  return <SellerChatRoomClient roomId={roomId} />;
}
