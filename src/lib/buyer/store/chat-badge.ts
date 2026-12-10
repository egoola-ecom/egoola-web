"use client";

import { useEffect, useState } from "react";
import { AuthError, getSession } from "@/lib/auth";
import { getMyUnreadCount } from "../buyer-chat-api";

// No push event tells the shell a new chat message arrived (the socket only
// connects while a chat room is open), so this polls instead of listening
// for an event the way `cart-badge.ts` does.
const POLL_MS = 30_000;

/** `null` while the first answer is on its way or the buyer is signed out. */
export function useUnreadMessageCount(): number | null {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (!getSession("buyer")) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCount(null);
      return;
    }
    let cancelled = false;
    const refresh = () => {
      getMyUnreadCount()
        .then((res) => {
          if (!cancelled) setCount(res.count);
        })
        .catch((err) => {
          if (!cancelled && err instanceof AuthError) setCount(null);
        });
    };
    refresh();
    const interval = setInterval(refresh, POLL_MS);
    window.addEventListener("focus", refresh);
    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  return count;
}
