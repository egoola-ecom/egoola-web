import { io, type Socket } from "socket.io-client";
import { type ActorType, getSession } from "./auth";
import { CHAT_API_BASE_URL } from "./env";
import type { ChatMessage } from "./chat-types";

/** Events egoola-chat-service's `/chat` namespace sends — see
 * egoola-chat-service/README.md "Sockets". Only the ones this app actually
 * listens for; `user:online`/`offline`/`joined`/`left` aren't used here. */
export interface ChatServerEvents {
  "chat:message": (message: ChatMessage) => void;
  "chat:message:sent": (ack: { tempId?: string; message: ChatMessage }) => void;
  "chat:typing": (payload: { roomId: string; userId: number }) => void;
  "chat:seen": (payload: { roomId: string; userId: number; seenAt: string }) => void;
  "auth:expired": () => void;
}

export interface ChatClientEvents {
  "room:join": (payload: { roomId: string }) => void;
  "room:leave": (payload: { roomId: string }) => void;
  "chat:typing": (payload: { roomId: string }) => void;
  "chat:message": (payload: {
    roomId: string;
    type: ChatMessage["type"];
    body?: string;
    file?: ChatMessage["file"];
    tempId?: string;
  }) => void;
  "chat:seen": (payload: { roomId: string }) => void;
}

export type ChatSocket = Socket<ChatServerEvents, ChatClientEvents>;

/** One socket per actor per mount — the chat window connects when it opens
 * and disconnects when it closes (see its `useEffect` cleanup), rather than
 * this module keeping a shared long-lived connection; simple over clever
 * for v1. Reuses the actor's own stored access token exactly as `authFetch`
 * does, on the handshake (`auth.token`), not a header (browsers can't set
 * custom headers on a websocket handshake). */
export function connectChatSocket(actorType: ActorType): ChatSocket {
  const session = getSession(actorType);
  return io(`${CHAT_API_BASE_URL}/chat`, {
    auth: { token: session?.access ?? "" },
    transports: ["websocket"],
  });
}
