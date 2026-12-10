import { ChatRoomScreen } from "@/components/shop/messages/chat-room-screen";

export const metadata = { title: "Messages — Egoola.com" };

export default async function Page({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await params;
  return <ChatRoomScreen roomId={roomId} />;
}
