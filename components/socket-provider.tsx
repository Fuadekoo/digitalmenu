"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { io, type Socket } from "socket.io-client";

interface SocketState {
  socket: Socket | null;
  connected: boolean;
}

const SocketContext = createContext<SocketState>({ socket: null, connected: false });

/**
 * Opens a single Socket.IO connection for the current page tree.
 * Admins are recognised server-side from their session cookie; guests from the
 * guest cookie. `tableId` additionally joins the table's room.
 */
export function SocketProvider({ children, tableId }: { children: ReactNode; tableId?: string }) {
  const [state, setState] = useState<SocketState>({ socket: null, connected: false });

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SOCKET_URL || undefined; // undefined = same origin
    const socket = io(url as string, {
      auth: { tableId },
      withCredentials: true,
      reconnection: true,
      reconnectionDelayMax: 10_000,
    });

    const sync = () => setState({ socket, connected: socket.connected });
    socket.on("connect", sync);
    socket.on("disconnect", sync);
    socket.io.on("reconnect", sync);
    setState({ socket, connected: socket.connected });

    return () => {
      socket.removeAllListeners();
      socket.io.removeAllListeners();
      socket.disconnect();
    };
  }, [tableId]);

  return <SocketContext.Provider value={state}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  return useContext(SocketContext);
}

/** Subscribe to a socket event; the latest handler is always used. */
export function useSocketEvent<T>(event: string, handler: (payload: T) => void) {
  const { socket } = useSocket();
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!socket) return;
    const listener = (payload: T) => handlerRef.current(payload);
    socket.on(event, listener);
    return () => {
      socket.off(event, listener);
    };
  }, [socket, event]);
}
